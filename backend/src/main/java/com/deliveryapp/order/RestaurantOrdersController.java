package com.deliveryapp.order;
import com.deliveryapp.account.*;
import jakarta.validation.Valid;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
@RestController
@RequestMapping("/api/restaurant-workspace/orders")
public class RestaurantOrdersController {
  private final AccountService accounts;
  private final OrderRepository repository;
  private final OrderService orders;
  public RestaurantOrdersController(AccountService accounts, OrderRepository repository, OrderService orders) {
    this.accounts=accounts;
    this.repository=repository;
    this.orders=orders;
  }
  @GetMapping @Transactional(readOnly=true)
  public List<OrderResponse> list(@RequestAttribute AuthenticatedUser authenticatedUser) {
    var account=accounts.requireRole(authenticatedUser, AccountRole.RESTAURANT);
    if(account.getRole().isAdministrator()) return orders.findAll();
    var ids=account.getRestaurantIds();
    if(ids.isEmpty()) return List.of();
    return repository.findAssignedRestaurantOrders(ids).stream().map(order -> {
      var full = orders.toResponse(order);
      var items = full.items().stream().filter(item -> ids.contains(item.restaurantId())).toList();
      int subtotal = items.stream().mapToInt(OrderItemResponse::lineTotal).sum();
      var status = full.status();
      if (status.ordinal() <= OrderStatus.READY.ordinal()) {
        status = items.stream().map(OrderItemResponse::restaurantStatus)
          .min(Comparator.naturalOrder()).orElse(status);
      }
      boolean canUpdate = status.ordinal() < OrderStatus.READY.ordinal();
      return new OrderResponse(full.id(), status, full.customerPhone(), full.customerAddress(),
        full.area(), items, subtotal, 0, subtotal, full.createdAt(), canUpdate, full.customerName(),
        full.deliveryAssigned(), full.deliveryPersonName(), full.deliveryPersonPhone(), full.notes(),
        full.locationNotes(), null, full.cancellationReason());
    }).toList();
  }

  @PutMapping("/{id}/status")
  @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
  @Transactional
  public void updateStatus(@RequestAttribute AuthenticatedUser authenticatedUser,@PathVariable Long id,@RequestParam OrderStatus status,@RequestParam(required=false) String restaurantId) {
    var account=accounts.requireRole(authenticatedUser,AccountRole.RESTAURANT);
    var order=repository.lockById(id).orElseThrow(()->new OrderNotFoundException(String.valueOf(id)));
    var candidates=order.getItems().stream().map(OrderItemEntity::getRestaurantId).distinct()
      .filter(restaurant -> account.getRole().isAdministrator() || account.getRestaurantIds().contains(restaurant)).toList();
    if(candidates.isEmpty()) throw new SecurityException("Only assigned restaurants can update this order");
    String selectedRestaurant=restaurantId;
    if(selectedRestaurant==null || selectedRestaurant.isBlank()) {
      if(candidates.size()!=1) throw new IllegalArgumentException("Choose the restaurant to update");
      selectedRestaurant=candidates.get(0);
    }
    if(!candidates.contains(selectedRestaurant)) throw new SecurityException("Only assigned restaurants can update this order");
    orders.updateRestaurantStatus(order,selectedRestaurant,status,authenticatedUser.uid());
  }

  @PostMapping("/{id}/cancel")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  @Transactional
  public void cancel(@RequestAttribute("authenticatedUser") AuthenticatedUser user, @PathVariable Long id,
      @Valid @RequestBody(required = false) CancelOrderRequest request) {
    var account = accounts.requireRole(user, AccountRole.RESTAURANT);
    if (account.getRole() == AccountRole.SUB_ADMIN) throw new SecurityException("This role cannot cancel orders.");
    var order = repository.lockById(id).orElseThrow(() -> new OrderNotFoundException(String.valueOf(id)));
    if (!account.getRole().isAdministrator() && order.getItems().stream()
        .noneMatch(item -> account.getRestaurantIds().contains(item.getRestaurantId()))) {
      throw new SecurityException("Only a restaurant on this order can cancel it.");
    }
    if (order.getStatus() == OrderStatus.OUT_FOR_DELIVERY || order.getStatus() == OrderStatus.DELIVERED) {
      throw new ResponseStatusException(HttpStatus.CONFLICT,
        "لا يمكن للمطعم إلغاء الطلب بعد استلامه للتوصيل. / The restaurant cannot cancel an order after pickup.");
    }
    orders.cancelLocked(order, request == null ? null : request.reason(), user.uid());
  }
}
