package com.deliveryapp.order;

import com.deliveryapp.restaurant.MenuItemEntity;
import com.deliveryapp.restaurant.RestaurantEntity;
import com.deliveryapp.restaurant.RestaurantService;
import com.deliveryapp.config.HomeSettingsService;
import com.deliveryapp.config.HomeSettingsController.Offer;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OrderService {
  private com.deliveryapp.notification.NotificationService notifications;
  @org.springframework.beans.factory.annotation.Autowired
  public void setNotifications(com.deliveryapp.notification.NotificationService notifications) {
    this.notifications=notifications;
  }
  private void notifyOrder(OrderEntity order, String actorUid) {
    if(notifications!=null) notifications.record(order, actorUid);
  }

  private final RestaurantService restaurantService;
  private final OrderRepository orderRepository;
  private final com.deliveryapp.account.AccountRepository accounts;

  private DeliveryRouting deliveryRouting;
  private DiscountCodes discounts;

  private ServiceFees serviceFees;
  private HomeSettingsService homeSettings;

  @org.springframework.beans.factory.annotation.Autowired
  void setHomeSettings(HomeSettingsService homeSettings) {
    this.homeSettings = homeSettings;
  }

  @org.springframework.beans.factory.annotation.Autowired
  void setServiceFees(ServiceFees serviceFees) {
    this.serviceFees = serviceFees;
  }

  @org.springframework.beans.factory.annotation.Autowired
  void setDiscountCodes(DiscountCodes discounts) {
    this.discounts = discounts;
  }

  @org.springframework.beans.factory.annotation.Autowired
  void setDeliveryRouting(DeliveryRouting deliveryRouting) {
    this.deliveryRouting = deliveryRouting;
  }

  DeliveryRouting.Quote quote(DeliveryRouting.Request request) {
    return deliveryRouting.quote(request.restaurantIds(), request.destination());
  }

  private final DeliveryAreaRepository deliveryAreas;
  private final java.time.Clock clock;

  @org.springframework.beans.factory.annotation.Autowired
  public OrderService(RestaurantService restaurantService, OrderRepository orderRepository, com.deliveryapp.account.AccountRepository accounts, DeliveryAreaRepository deliveryAreas) {
    this(restaurantService, orderRepository, accounts, deliveryAreas, java.time.Clock.systemUTC());
  }

  OrderService(RestaurantService restaurantService, OrderRepository orderRepository, com.deliveryapp.account.AccountRepository accounts, DeliveryAreaRepository deliveryAreas, java.time.Clock clock) {
    this.restaurantService = restaurantService;
    this.orderRepository = orderRepository;
    this.accounts = accounts;
    this.deliveryAreas = deliveryAreas;
    this.clock = clock;
  }

  static final String ORDERS_PAUSED_MESSAGE = "Kapinda is not accepting orders right now. Please call support.";

  @Transactional
  public OrderResponse create(String customerUid, CreateOrderRequest request) {
    if (homeSettings != null && homeSettings.ordersPaused())
      throw new IllegalArgumentException(ORDERS_PAUSED_MESSAGE);
    if (request.customerName() == null || request.customerName().isBlank())
      throw new IllegalArgumentException("اسم العميل مطلوب / Customer name is required");
    if (request.customerName().length() > 100)
      throw new IllegalArgumentException("الاسم يجب ألا يتجاوز ١٠٠ حرف / Name must not exceed 100 characters");
    if (request.customerAddress() == null || request.customerAddress().isBlank())
      throw new IllegalArgumentException(CreateOrderRequest.ADDRESS_REQUIRED);
    if (request.customerAddress().length() > 255)
      throw new IllegalArgumentException(CreateOrderRequest.ADDRESS_TOO_LONG);
    if (request.destination() == null && deliveryRouting != null && deliveryRouting.configured()) {
      throw new IllegalArgumentException("Choose a delivery location on the map. / حدد موقع التوصيل على الخريطة.");
    }
    var area = request.destination() != null ? null : deliveryAreas.findByName(request.area() == null ? "" : request.area().trim())
      .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "Select a supported delivery area"));
    if (area != null && request.customerAddress().strip().length() < 8) {
      throw new IllegalArgumentException("Enter the full delivery address.");
    }
    List<OrderItemEntity> orderItems = new ArrayList<>();
    var offerDate = java.time.LocalDate.now(clock.withZone(java.time.ZoneId.of("Africa/Cairo")));
    List<Offer> offers = homeSettings == null ? List.of() : homeSettings.pricingOffers(offerDate);
    var usedOffers = new java.util.HashSet<Offer>();

    for (CreateOrderItemRequest requestItem : request.items()) {
      RestaurantEntity restaurant = restaurantService.findEntityById(requestItem.restaurantId());
      MenuItemEntity menuItem = restaurantService.findMenuItemEntity(requestItem.restaurantId(), requestItem.menuItemId());
      if (!restaurant.isActive() || !menuItem.isActive()) {
        throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT,
          "This restaurant or item is currently inactive. Please update your basket.");
      }
      if (!com.deliveryapp.restaurant.StoreHours.isOpen(restaurant.getDetails(), clock)) {
        throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT, "Restaurant is currently closed. / المطعم مغلق حالياً.");
      }
      if (requestItem.quantity() < 1 || requestItem.quantity() > 100) throw new IllegalArgumentException("Quantity must be between 1 and 100");
      var configuration = ProductConfiguration.price(menuItem.getOptions(), requestItem.selections());
      var campaign = HomeSettingsService.bestOffer(offers, restaurant.getId(), menuItem.getId()).orElse(null);
      int unitPrice = menuItem.configuredPrice(offerDate, configuration.extra(), configuration.sizePrice());
      if (campaign != null) {
        int discounted = menuItem.configuredPrice(offerDate, configuration.extra(), configuration.sizePrice(), campaign.discountPercent());
        if (discounted < unitPrice && campaign.id() != null) usedOffers.add(campaign);
        unitPrice = discounted;
      }
      if (requestItem.expectedPrice() != null && requestItem.expectedPrice() != unitPrice) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT, "Price changed. Please remove and re-add the item to review the current price. / تغير السعر، احذف المنتج وأضفه مرة أخرى لمراجعة السعر الحالي.");
      int lineTotal = Math.multiplyExact(unitPrice, requestItem.quantity());

      var line = new OrderItemEntity(
        restaurant.getId(),
        restaurant.getName(),
        menuItem.getId(),
        menuItem.getName(),
        requestItem.quantity(),
        unitPrice,
        lineTotal
      );
      line.setSelectedOptions(configuration.storedOptions());
      orderItems.add(line);
    }

    int subtotal = orderItems.stream().mapToInt(OrderItemEntity::getLineTotal).reduce(0, Math::addExact);
    int deliveryFee = area != null ? area.getFee() : deliveryRouting.quote(
      orderItems.stream().map(OrderItemEntity::getRestaurantId).toList(), request.destination()).fee();
    if (area == null && !java.util.Objects.equals(request.expectedDeliveryFee(), deliveryFee)) {
      throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT,
        "The delivery fee has changed. Review the new fee and try again. / تغيرت رسوم التوصيل. راجع الرسوم الجديدة وحاول مرة أخرى.");
    }
    int deliveryDiscount = 0;
    if (request.discountCode() != null && !request.discountCode().isBlank()) {
      if (customerUid == null) throw new SecurityException("Sign in to use a discount code.");
      deliveryDiscount = discounts.redeem(request.discountCode(), deliveryFee,
        request.expectedDiscount(), java.time.LocalDate.now(clock.withZone(java.time.ZoneId.of("Africa/Cairo"))));
    }
    int serviceFee = serviceFees == null ? 0 : serviceFees.settings().fee(subtotal);
    int expectedServiceFee = request.expectedServiceFee() == null ? 0 : request.expectedServiceFee();
    if (expectedServiceFee != serviceFee) {
      throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT,
        "The service fee has changed. Review the updated total and try again.");
    }
    OrderEntity order = new OrderEntity(
      OrderStatus.PLACED,
      customerUid,
      request.customerPhone(),
      request.customerAddress().strip(),
      area == null ? "" : area.getName(),
      subtotal,
      deliveryFee,
      Math.addExact(Math.addExact(subtotal, deliveryFee - deliveryDiscount), serviceFee),
      clock.instant()
    );
    order.setServiceFee(serviceFee);
    order.setDeliveryDiscount(deliveryDiscount);
    if (deliveryDiscount > 0) order.setDiscountCode(DiscountCodes.normalize(request.discountCode()));

    String notes = request.notes() == null ? "" : request.notes().strip();
    if (request.destination() != null) {
      var pin = request.destination();
      String latitude = String.format(java.util.Locale.ROOT, "%.6f", pin.latitude());
      String longitude = String.format(java.util.Locale.ROOT, "%.6f", pin.longitude());
      String map = "Map: https://www.openstreetmap.org/?mlat=" + latitude + "&mlon=" + longitude
        + "#map=17/" + latitude + "/" + longitude;
      notes = notes.isEmpty() ? map : notes + "\n" + map;
    }
    if (notes.length() > 1000) throw new IllegalArgumentException("Order notes must not exceed 1000 characters");
    order.setNotes(notes.isEmpty() ? null : notes);
    order.setLocationNotes(request.locationNotes());
    order.setCustomerName(request.customerName().strip());
    orderItems.forEach(order::addItem);
    if (!usedOffers.isEmpty()) homeSettings.recordOrderUsage(usedOffers, offerDate);
    OrderEntity saved=orderRepository.save(order);
    notifyOrder(saved, customerUid);
    return toResponse(saved);
  }

  @Transactional(readOnly = true)
  public OrderResponse findByIdForCustomer(String customerUid, String id) {
    Long numericId = parseId(id);
    OrderEntity order = orderRepository.findById(numericId).orElseThrow(() -> new OrderNotFoundException(id));
    if (!customerUid.equals(order.getCustomerUid())) throw new OrderNotFoundException(id);
    return toResponse(order);
  }

  @Transactional(readOnly = true)
  public List<OrderResponse> findAll() {
    return orderRepository.findAll().stream()
      .sorted((left, right) -> right.getCreatedAt().compareTo(left.getCreatedAt()))
      .map(this::toResponse)
      .toList();
  }

  @Transactional(readOnly = true)
  public List<OrderResponse> findAllForCustomer(String customerUid) {
    if (customerUid == null || customerUid.isBlank()) throw new SecurityException("A signed-in account is required");
    return orderRepository.findAllByCustomerUidOrderByCreatedAtDesc(customerUid).stream()
      .filter(order -> customerUid.equals(order.getCustomerUid()))
      .map(this::toResponse).toList();
  }

  @Transactional
  public OrderResponse updateStatus(String id, OrderStatus status, String actorUid) {
    OrderEntity order = orderRepository.lockById(parseId(id)).orElseThrow(() -> new OrderNotFoundException(id));
    if (order.getStatus() == status) return toResponse(order);
    order.setStatus(status, clock.instant());
    notifyOrder(order, actorUid);
    return toResponse(order);
  }

  @Transactional
  public void cancel(String id, String reason, String actorUid) {
    var order = orderRepository.lockById(parseId(id)).orElseThrow(() -> new OrderNotFoundException(id));
    cancelLocked(order, reason, actorUid);
  }

  void cancelLocked(OrderEntity order, String reason, String actorUid) {
    if (order.getStatus() == OrderStatus.CANCELLED) return;
    order.cancel(reason);
    notifyOrder(order, actorUid);
  }

  OrderResponse toResponse(OrderEntity order) {
    var courier = deliveryAccount(order);
    return new OrderResponse(
      String.valueOf(order.getId()),
      order.getStatus(),
      order.getCustomerPhone(),
      order.getCustomerAddress(),
      order.getArea(),
      order.getItems().stream()
        .map(item -> {
          var options = OrderOptions.decode(item.getSelectedOptions());
          return new OrderItemResponse(
          item.getRestaurantId(),
          item.getRestaurantName(),
          item.getMenuItemId(),
          item.getItemName(),
          item.getQuantity(),
          item.getUnitPrice(),
          item.getLineTotal(),
          item.getRestaurantStatus(), options.summary(), options.ar(), options.en()
          );
        })
        .toList(),
      order.getSubtotal(),
      order.getDeliveryFee(),
      order.getTotal(),
      order.getCreatedAt(),
      false,
      customerName(order),
      order.getDeliveryPersonUid() != null,
      courier.map(com.deliveryapp.account.AccountEntity::getDisplayName).map(String::trim).orElse(""),
      courier.map(com.deliveryapp.account.AccountEntity::getPhoneNumber).map(String::trim).orElse(""), order.getNotes(), order.getLocationNotes(),
      order.getDiscountCode(), order.getCancellationReason(), order.getServiceFee(),
      order.getDeliveryDiscount(), order.getDeliveredAt()
    );
  }

  @Transactional
  public void updateRestaurantStatus(OrderEntity order, String restaurantId, OrderStatus next, String actorUid) {
    var previous = order.getStatus();
    order.updateRestaurantStatus(restaurantId, next);
    if (previous != order.getStatus()) notifyOrder(order, actorUid);
  }

  java.util.Optional<com.deliveryapp.account.AccountEntity> deliveryAccount(OrderEntity order) {
    if (order.getDeliveryPersonUid() == null || order.getDeliveryPersonUid().isBlank()) return java.util.Optional.empty();
    return accounts.findById(order.getDeliveryPersonUid());
  }

  String customerName(OrderEntity order) {
    if (order.getCustomerName() != null && !order.getCustomerName().isBlank()) return order.getCustomerName().strip();
    if (order.getCustomerUid() == null || order.getCustomerUid().isBlank()) return "";
    return accounts.findById(order.getCustomerUid())
      .map(com.deliveryapp.account.AccountEntity::getDisplayName)
      .map(String::trim).orElse("");
  }

  private Long parseId(String id) {
    try {
      return Long.parseLong(id);
    } catch (NumberFormatException exception) {
      throw new OrderNotFoundException(id);
    }
  }
}
