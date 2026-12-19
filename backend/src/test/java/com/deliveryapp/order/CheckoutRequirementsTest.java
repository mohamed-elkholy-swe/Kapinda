package com.deliveryapp.order;

import com.deliveryapp.account.*;
import com.deliveryapp.config.HomeSettingsController.Offer;
import com.deliveryapp.config.HomeSettingsService;
import com.deliveryapp.restaurant.*;
import com.deliveryapp.shared.ApiExceptionHandler;
import java.time.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class CheckoutRequirementsTest {
  @Test void checkoutAppliesStoreSelectedAndSingleItemOffersToTheCorrectLines() {
    var repository = mock(OrderRepository.class);
    var restaurants = mock(RestaurantService.class);
    var home = mock(HomeSettingsService.class);
    var routing = mock(DeliveryRouting.class);
    var service = new OrderService(restaurants, repository, mock(AccountRepository.class),
        mock(DeliveryAreaRepository.class), clock("2026-11-17T14:00:00Z"));
    service.setDeliveryRouting(routing);
    service.setHomeSettings(home);
    var pin = new DeliveryRouting.Pin(30.19, 31.13);
    var today = LocalDate.parse("2026-11-17");
    var primary = new RestaurantEntity("r", "Kitchen", "food", "New", "30 min", 0, "restaurant");
    var other = new RestaurantEntity("s", "Other", "food", "New", "30 min", 0, "restaurant");
    var featured = new MenuItemEntity("i", "Featured", "", 100);
    var regular = new MenuItemEntity("j", "Regular", "", 100);
    var secondRegular = new MenuItemEntity("m", "Another regular", "", 100);
    var individual = new MenuItemEntity("k", "Individual", "", 100);
    individual.setPercentageOffer(40, today, today);
    var excluded = new MenuItemEntity("l", "Excluded", "", 100);
    excluded.setPercentageOffer(50, today.minusDays(2), today.minusDays(1));
    when(restaurants.findEntityById("r")).thenReturn(primary);
    when(restaurants.findEntityById("s")).thenReturn(other);
    when(restaurants.findMenuItemEntity("r", "i")).thenReturn(featured);
    when(restaurants.findMenuItemEntity("r", "j")).thenReturn(regular);
    when(restaurants.findMenuItemEntity("r", "m")).thenReturn(secondRegular);
    when(restaurants.findMenuItemEntity("r", "k")).thenReturn(individual);
    when(restaurants.findMenuItemEntity("s", "l")).thenReturn(excluded);
    var all = new Offer("Store", "Store", "", "", "r", "all", false, List.of(), 20);
    var selected = new Offer("Selected", "Selected", "", "", "r", "selected", false, List.of("i", "k"), 30);
    when(home.pricingOffers(today)).thenReturn(List.of(all, selected,
        new Offer("Hidden", "Hidden", "", "", "s", "hidden", true, List.of(), 80)));
    when(routing.quote(anyList(), eq(pin))).thenReturn(new DeliveryRouting.Quote(25, 3));
    when(repository.save(any())).thenAnswer(call -> call.getArgument(0));

    var items = List.of(
        new CreateOrderItemRequest("r", "i", 2, List.of(), 70),
        new CreateOrderItemRequest("r", "j", 1, List.of(), 80),
        new CreateOrderItemRequest("r", "m", 1, List.of(), 80),
        new CreateOrderItemRequest("r", "k", 1, List.of(), 60),
        new CreateOrderItemRequest("s", "l", 1, List.of(), 100));
    var order = service.create("buyer", new CreateOrderRequest("Ahmed", "01012345678", "Street 12, floor 2",
        null, items, null, pin, 25, null, null, null, 0));
    assertEquals(460, order.subtotal());
    assertEquals(485, order.total());
    verify(home).recordOrderUsage(Set.of(all, selected), today);
  }

  @Test void pricesGeoapifyDistanceInMeters() throws Exception {
    var body = new com.fasterxml.jackson.databind.ObjectMapper().readTree("""
      {"features":[{"properties":{"distance":3000}}]}
      """);
    assertEquals(new DeliveryRouting.Quote(25, 3, "geoapify"), DeliveryRouting.readQuote(body, true));
  }

  @ParameterizedTest
  @CsvSource({"429, 0, 2", "200, 7001, 1"})
  void usesConfiguredBackupForProviderFailureButHonorsRange(int primaryStatus, int primaryDistance, int requests) throws Exception {
    var restaurants = mock(RestaurantService.class);
    var restaurant = new RestaurantEntity("r", "Kitchen", "food", "New", "30 min", 0, "restaurant");
    var details = new RestaurantDetails();
    details.latitude = 30.19;
    details.longitude = 31.13;
    restaurant.setDetails(details);
    when(restaurants.findEntityById("r")).thenReturn(restaurant);
    var http = mock(java.net.http.HttpClient.class);
    when(http.send(any(java.net.http.HttpRequest.class), org.mockito.ArgumentMatchers.<java.net.http.HttpResponse.BodyHandler<String>>any()))
        .thenAnswer(call -> {
          java.net.http.HttpRequest request = call.getArgument(0);
          @SuppressWarnings("unchecked")
          java.net.http.HttpResponse<String> response = mock(java.net.http.HttpResponse.class);
          boolean primary = request.uri().getHost().equals("api.geoapify.com");
          when(response.statusCode()).thenReturn(primary ? primaryStatus : 200);
          when(response.body()).thenReturn(primary
              ? "{\"features\":[{\"properties\":{\"distance\":%s}}]}".formatted(primaryDistance)
              : "{\"code\":\"Ok\",\"routes\":[{\"distance\":3000}]}");
          return response;
        });
    var routing = new DeliveryRouting(restaurants, new com.fasterxml.jackson.databind.ObjectMapper(),
        "https://routing.example.test", "test", http);
    var pin = new DeliveryRouting.Pin(30.20, 31.14);
    if (primaryStatus == 200) {
      var error = assertThrows(org.springframework.web.server.ResponseStatusException.class, () -> routing.quote(List.of("r"), pin));
      assertEquals(422, error.getStatusCode().value());
    } else {
      assertEquals(new DeliveryRouting.Quote(25, 3, "osrm"), routing.quote(List.of("r"), pin));
    }
    verify(http, times(requests)).send(any(), any());
  }

  @Test void limitsUnroundedDrivingDistanceForBothRoutingProviders() throws Exception {
    var json = new com.fasterxml.jackson.databind.ObjectMapper();
    for (boolean geoapify : new boolean[]{true, false}) {
      String response = geoapify
        ? "{\"features\":[{\"properties\":{\"distance\":%s}}]}"
        : "{\"routes\":[{\"distance\":%s}]}";
      var boundary = DeliveryRouting.readQuote(json.readTree(response.formatted("7000")), geoapify);
      assertEquals(7.0, boundary.kilometers());
      assertEquals(45, boundary.fee());
      var beyond = json.readTree(response.formatted("7000.1"));
      var error = assertThrows(org.springframework.web.server.ResponseStatusException.class,
        () -> DeliveryRouting.readQuote(beyond, geoapify));
      assertEquals(422, error.getStatusCode().value());
      assertTrue(error.getReason().startsWith("We don't deliver to this location yet."));
    }
  }

  @Test void deliveryDiscountDoesNotReduceTheServiceFeeBase() {
    var repository = mock(OrderRepository.class);
    var restaurants = mock(RestaurantService.class);
    var routing = mock(DeliveryRouting.class);
    var discountCodes = mock(DiscountCodes.class);
    var fees = mock(ServiceFees.class);
    var service = new OrderService(restaurants, repository, mock(AccountRepository.class),
      mock(DeliveryAreaRepository.class), clock("2026-11-17T14:00:00Z"));
    service.setDeliveryRouting(routing);
    service.setDiscountCodes(discountCodes);
    service.setServiceFees(fees);

    var restaurant = new RestaurantEntity("r", "Kitchen", "food", "New", "30 min", 0, "restaurant");
    var item = new MenuItemEntity("i", "Meal", "", 100);
    var pin = new DeliveryRouting.Pin(30.19, 31.13);
    var items = List.of(new CreateOrderItemRequest("r", "i", 1));
    var today = LocalDate.parse("2026-11-17");
    when(restaurants.findEntityById("r")).thenReturn(restaurant);
    when(restaurants.findMenuItemEntity("r", "i")).thenReturn(item);
    when(routing.quote(List.of("r"), pin)).thenReturn(new DeliveryRouting.Quote(25, 3));
    when(fees.settings()).thenReturn(new ServiceFees.Settings(ServiceFees.Mode.PERCENTAGE, 10));
    when(repository.save(any())).thenAnswer(call -> call.getArgument(0));
    when(discountCodes.redeem("DELIVERY", 25, 20, today)).thenReturn(20);

    assertThrows(org.springframework.web.server.ResponseStatusException.class, () ->
      service.create("buyer", new CreateOrderRequest("Ahmed", "01012345678", "Street 12, floor 2",
        null, items, null, pin, 25, "DELIVERY", 20, null, 8)));
    verifyNoInteractions(repository);

    var deliveryDiscount = service.create("buyer", new CreateOrderRequest("Ahmed", "01012345678",
      "Street 12, floor 2", null, items, null, pin, 25, "DELIVERY", 20, null, 10));
    assertEquals(115, deliveryDiscount.total());
    assertEquals(10, deliveryDiscount.serviceFee());
    assertEquals(20, deliveryDiscount.deliveryDiscount());
  }

  @Test void checkoutCanPostADeliveryQuote() throws Exception {
    var orders = mock(OrderService.class);
    var accounts = mock(AccountService.class);
    var buyer = new AuthenticatedUser("buyer", "buyer@example.com");
    var request = new DeliveryRouting.Request(List.of("r"), new DeliveryRouting.Pin(30.19, 31.13));
    when(accounts.requireShoppingAccess(buyer)).thenReturn(new AccountEntity(buyer.uid(), buyer.email(), AccountRole.CUSTOMER, AccountStatus.ACTIVE));
    when(orders.quote(request)).thenReturn(new DeliveryRouting.Quote(25, 3));
    var mvc = MockMvcBuilders.standaloneSetup(new OrderController(orders, accounts)).build();

    mvc.perform(post("/api/orders/delivery-quote")
        .requestAttr("authenticatedUser", buyer)
        .contentType("application/json")
        .content("""
          {"restaurantIds":["r"],"destination":{"latitude":30.19,"longitude":31.13}}
          """))
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.fee").value(25))
      .andExpect(jsonPath("$.kilometers").value(3));

    verify(accounts).requireShoppingAccess(buyer);
    verify(orders).quote(request);
  }

  @ParameterizedTest
  @CsvSource({
    "0,20", "1999,20", "2000,20", "2001,25", "2200,25", "3000,25", "3001,30", "4000,30", "5800,40", "10000,60"})
  void pricesDrivingDistanceWithATwoKilometerBase(double meters, int expectedFee) {
    assertEquals(expectedFee, DeliveryRouting.feeForMeters(meters));
  }

  @Test void identifiesMissingRoutingSetupAndRestaurantPickupSeparately() {
    var restaurants = mock(RestaurantService.class);
    var json = new com.fasterxml.jackson.databind.ObjectMapper();
    var destination = new DeliveryRouting.Pin(30.19, 31.13);
    var offline = new DeliveryRouting(restaurants, json, "");
    var setupError = assertThrows(org.springframework.web.server.ResponseStatusException.class,
      () -> offline.quote(List.of("r"), destination));
    assertEquals(503, setupError.getStatusCode().value());
    assertTrue(setupError.getReason().contains("has not been set up"));
    verifyNoInteractions(restaurants);

    when(restaurants.findEntityById("r"))
      .thenReturn(new RestaurantEntity("r", "Kitchen", "food", "New", "30 min", 0, "restaurant"));
    var configured = new DeliveryRouting(restaurants, json, "https://routing.example.test");
    var pickupError = assertThrows(org.springframework.web.server.ResponseStatusException.class,
      () -> configured.quote(List.of("r"), destination));
    assertEquals(409, pickupError.getStatusCode().value());
    assertTrue(pickupError.getReason().contains("Kitchen"));
  }

  @Test void mapCheckoutUsesAuthoritativeFeeAndRequiresADetailedAddress() {
    var repository = mock(OrderRepository.class);
    var restaurants = mock(RestaurantService.class);
    var areas = mock(DeliveryAreaRepository.class);
    var routing = mock(DeliveryRouting.class);
    var restaurant = new RestaurantEntity("r", "Kitchen", "food", "New", "30 min", 0, "restaurant");
    var item = new MenuItemEntity("i", "Meal", "", 50);
    restaurant.addMenuItem(item);
    when(restaurants.findEntityById("r")).thenReturn(restaurant);
    when(restaurants.findMenuItemEntity("r", "i")).thenReturn(item);
    when(repository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
    var service = new OrderService(restaurants, repository, mock(AccountRepository.class), areas,
      clock("2026-11-17T14:00:00Z"));
    service.setDeliveryRouting(routing);
    var pin = new DeliveryRouting.Pin(30.19, 31.13);
    var items = List.of(new CreateOrderItemRequest("r", "i", 1));
    when(routing.quote(List.of("r"), pin)).thenReturn(new DeliveryRouting.Quote(25, 3));

    String address = "Street 12, floor 2";
    assertEquals(CreateOrderRequest.ADDRESS_REQUIRED, assertThrows(IllegalArgumentException.class, () ->
      service.create("buyer", new CreateOrderRequest("Ahmed", "01012345678", "  ", null, items, null, pin, 25))).getMessage());
    verifyNoInteractions(repository, restaurants, areas, routing);
    assertThrows(org.springframework.web.server.ResponseStatusException.class, () ->
      service.create("buyer", new CreateOrderRequest("Ahmed", "01012345678", address, null, items, null, pin, 20)));
    verifyNoInteractions(repository, areas);

    var order = service.create("buyer", new CreateOrderRequest("Ahmed", "01012345678", "  " + address + "  ", null, items, null, pin, 25));
    assertEquals(address, order.customerAddress());
    assertEquals(25, order.deliveryFee());
    assertEquals(75, order.total());
    assertTrue(order.notes().contains("https://www.openstreetmap.org/?mlat=30.190000&mlon=31.130000"));

    var codes = mock(DiscountCodeRepository.class);
    var today = java.time.LocalDate.parse("2026-11-17");
    var code = new DiscountCode("SAVE", 60, 1, today, today, DiscountCodes.Mode.FIXED);
    when(codes.findByCode("SAVE")).thenReturn(Optional.of(code));
    service.setDiscountCodes(new DiscountCodes(codes));

    var incorrectDiscount = new CreateOrderRequest("Ahmed", "01012345678", address, null, items, null, pin, 25, "SAVE", 60);
    assertThrows(org.springframework.web.server.ResponseStatusException.class, () -> service.create("buyer", incorrectDiscount));
    assertEquals(0, code.used);

    var discounted = new CreateOrderRequest("Ahmed", "01012345678", address, null, items, null, pin, 25, "save", 25);
    assertEquals(50, service.create("buyer", discounted).total());
    assertEquals(1, code.used);
    assertThrows(org.springframework.web.server.ResponseStatusException.class, () -> service.create("buyer", discounted));
    assertEquals(1, code.used);
  }

  @Test void percentageDiscountUsesOnlyDeliveryAndStopsAtEitherLimit() {
    var starts = LocalDate.parse("2026-11-17");
    var ends = starts.plusDays(1);
    var code = new DiscountCode("SAVE", 50, 2, starts, ends, DiscountCodes.Mode.PERCENTAGE);
    var repository = mock(DiscountCodeRepository.class);
    when(repository.findByCode("SAVE")).thenReturn(Optional.of(code));
    var discounts = new DiscountCodes(repository);

    assertThrows(org.springframework.web.server.ResponseStatusException.class,
      () -> discounts.redeem("save", 25, 13, starts.minusDays(1)));
    assertEquals(13, discounts.redeem("save", 25, 13, ends));
    assertThrows(org.springframework.web.server.ResponseStatusException.class,
      () -> discounts.redeem("save", 25, 13, ends.plusDays(1)));
    assertEquals(1, code.used);
    assertEquals(13, discounts.redeem("save", 25, 13, ends));
    assertThrows(org.springframework.web.server.ResponseStatusException.class,
      () -> discounts.redeem("save", 25, 13, ends));
    assertEquals(2, code.used);
  }
  private Clock clock(String value) {
    return Clock.fixed(Instant.parse(value), ZoneOffset.UTC);
  }
  private CreateOrderRequest request(String name) {
    return new CreateOrderRequest(name,"01012345678","Customer address","City",List.of(new CreateOrderItemRequest("r","i",1)));
  }

  @Test void rejectsPausedOrdersAndBlankNamesBeforeSavingOrNotifying() {
    var repository=mock(OrderRepository.class);
    var restaurants=mock(RestaurantService.class);
    var profiles=mock(AccountRepository.class);
    var areas=mock(DeliveryAreaRepository.class);
    var closed=new OrderService(restaurants,repository,profiles,areas,clock("2026-11-17T02:00:00Z"));
    var home = mock(com.deliveryapp.config.HomeSettingsService.class);
    when(home.ordersPaused()).thenReturn(true);
    closed.setHomeSettings(home);
    for (var uid : new String[]{
      null,"buyer"}) {
      assertEquals(OrderService.ORDERS_PAUSED_MESSAGE,assertThrows(IllegalArgumentException.class,()->closed.create(uid,request("Ahmed"))).getMessage());
    }
    var open=new OrderService(restaurants,repository,profiles,areas,clock("2026-11-17T02:00:00Z"));
    when(home.ordersPaused()).thenReturn(false);
    open.setHomeSettings(home);
    for (var name : new String[]{
      null,"","   ","\t\n","a".repeat(101)})
      assertThrows(IllegalArgumentException.class,()->open.create("buyer",request(name)));
    verifyNoInteractions(repository,restaurants,profiles,areas);
  }

  @Test void savesCheckoutNameForGuestsAndMembersDuringFormerClosureHours() {
    var repository=mock(OrderRepository.class);
    var restaurants=mock(RestaurantService.class);
    var areas=mock(DeliveryAreaRepository.class);
    var profiles=mock(AccountRepository.class);
    var area=new DeliveryArea();
    area.update("City",18);
    when(areas.findByName("City")).thenReturn(Optional.of(area));
    var restaurant=new RestaurantEntity("r","Kitchen","food","New","30 min",0,"restaurant");
    var item=new MenuItemEntity("i","Meal","",50);
    restaurant.addMenuItem(item);
    when(restaurants.findEntityById("r")).thenReturn(restaurant);
    when(restaurants.findMenuItemEntity("r","i")).thenReturn(item);
    when(repository.save(any())).thenAnswer(invocation->invocation.getArgument(0));
    var service=new OrderService(restaurants,repository,profiles,areas,clock("2026-11-17T02:00:00Z"));
    for (var uid : new String[]{
      null,"buyer"}) {
      var response=service.create(uid,request("  أحمد علي  "));
      assertEquals("أحمد علي",response.customerName());
      assertEquals(Instant.parse("2026-11-17T02:00:00Z"),response.createdAt());
    }
    verifyNoInteractions(profiles);
  }

  @Test void apiRequiresNameForGuestRequestsAndReturnsBilingualValidationMessage() throws Exception {
    var service=mock(OrderService.class);
    var mvc=MockMvcBuilders.standaloneSetup(new OrderController(service,mock(AccountService.class)))
      .setControllerAdvice(new ApiExceptionHandler()).build();
    var mapper=new com.fasterxml.jackson.databind.ObjectMapper();
    for (var name : new String[]{
      null,"","  ","a".repeat(101)}) {
      var body=new HashMap<String,Object>();
      if(name!=null) body.put("customerName",name);
      body.put("customerPhone","01012345678");
      body.put("customerAddress","Customer address");
      body.put("area","City");
      body.put("items",List.of(Map.of("restaurantId","r","menuItemId","i","quantity",1)));
      mvc.perform(post("/api/orders").contentType("application/json").content(mapper.writeValueAsString(body)))
        .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString(" / ")));
    }
    verifyNoInteractions(service);
  }

  @Test void apiRejectsInvalidCheckoutFieldsBeforeProcessingTheOrder() throws Exception {
    var orders = mock(OrderService.class);
    var buyer = new AuthenticatedUser("buyer", "buyer@example.com");
    var mvc = MockMvcBuilders.standaloneSetup(new OrderController(orders, mock(AccountService.class)))
      .setControllerAdvice(new ApiExceptionHandler()).build();
    var json = new com.fasterxml.jackson.databind.ObjectMapper();
    var valid = Map.<String, Object>of(
      "customerName", "Ahmed", "customerPhone", "01012345678", "customerAddress", "Street 12, floor 2",
      "destination", Map.of("latitude", 30.19, "longitude", 31.13), "expectedDeliveryFee", 25,
      "items", List.of(Map.of("restaurantId", "r", "menuItemId", "i", "quantity", 1)));

    for (String address : Arrays.asList(null, "", " \t\n ", "a".repeat(256))) {
      var body = new HashMap<>(valid);
      if (address == null) body.remove("customerAddress");
      else body.put("customerAddress", address);
      mvc.perform(post("/api/orders").requestAttr("authenticatedUser", buyer)
          .contentType("application/json").content(json.writeValueAsString(body)))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.message").value(address == null || address.isBlank()
          ? CreateOrderRequest.ADDRESS_REQUIRED : CreateOrderRequest.ADDRESS_TOO_LONG));
    }

    for (String field : List.of("customerPhone", "destination", "expectedDeliveryFee", "items")) {
      var body = new HashMap<>(valid);
      body.remove(field);
      mvc.perform(post("/api/orders").requestAttr("authenticatedUser", buyer)
          .contentType("application/json").content(json.writeValueAsString(body)))
        .andExpect(status().isBadRequest());
    }

    for (var invalid : List.of(Map.entry("customerPhone", "+--(()--)+"),
        Map.entry("destination", Map.of("latitude", 86, "longitude", 31.13)),
        Map.entry("items", Collections.singletonList(null)))) {
      var body = new HashMap<>(valid);
      body.put(invalid.getKey(), invalid.getValue());
      mvc.perform(post("/api/orders").requestAttr("authenticatedUser", buyer)
          .contentType("application/json").content(json.writeValueAsString(body)))
        .andExpect(status().isBadRequest());
    }
    verifyNoInteractions(orders);

    mvc.perform(post("/api/orders").requestAttr("authenticatedUser", buyer)
        .contentType("application/json").content(json.writeValueAsString(valid)))
      .andExpect(status().isCreated());
    verify(orders).create(eq(buyer.uid()), argThat(request -> request.customerAddress().equals("Street 12, floor 2")));
  }

  @Test void savedOrderNameTakesPriorityOverLaterProfileChanges() {
    var profiles=mock(AccountRepository.class);
    var service=new OrderService(mock(RestaurantService.class),mock(OrderRepository.class),profiles,mock(DeliveryAreaRepository.class));
    var order=new OrderEntity(OrderStatus.PLACED,"buyer","phone","address","City",50,18,68,Instant.now());
    order.setCustomerName("Original checkout name");
    assertEquals("Original checkout name",service.toResponse(order).customerName());
    verifyNoInteractions(profiles);
  }
}
