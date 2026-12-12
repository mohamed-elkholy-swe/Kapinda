package com.deliveryapp.order;

import com.deliveryapp.account.*;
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
  @Test void pricesGeoapifyDistanceInMeters() throws Exception {
    var body = new com.fasterxml.jackson.databind.ObjectMapper().readTree("""
      {"features":[{"properties":{"distance":3000}}]}
      """);
    assertEquals(new DeliveryRouting.Quote(25, 3, "geoapify"), DeliveryRouting.readQuote(body, true));
  }

  @Test void limitsUnroundedDrivingDistanceForBothRoutingProviders() throws Exception {
    var json = new com.fasterxml.jackson.databind.ObjectMapper();
    for (boolean geoapify : new boolean[]{true, false}) {
      String response = geoapify
        ? "{\"features\":[{\"properties\":{\"distance\":%s}}]}"
        : "{\"routes\":[{\"distance\":%s}]}";
      var boundary = DeliveryRouting.readQuote(json.readTree(response.formatted("6500")), geoapify);
      assertEquals(6.5, boundary.kilometers());
      assertEquals(45, boundary.fee());
      var beyond = json.readTree(response.formatted("6500.1"));
      var error = assertThrows(org.springframework.web.server.ResponseStatusException.class,
        () -> DeliveryRouting.readQuote(beyond, geoapify));
      assertEquals(422, error.getStatusCode().value());
      assertTrue(error.getReason().startsWith("We don't deliver to this location yet."));
    }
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

  @Test void mapCheckoutUsesAuthoritativeFeeAndAllowsAnEmptyAddress() {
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

    assertThrows(org.springframework.web.server.ResponseStatusException.class, () ->
      service.create("buyer", new CreateOrderRequest("Ahmed", "01012345678", null, null, items, null, pin, 20)));
    verifyNoInteractions(repository, areas);

    var order = service.create("buyer", new CreateOrderRequest("Ahmed", "01012345678", null, null, items, null, pin, 25));
    assertEquals("", order.customerAddress());
    assertEquals(25, order.deliveryFee());
    assertEquals(75, order.total());
    assertTrue(order.notes().contains("https://www.openstreetmap.org/?mlat=30.190000&mlon=31.130000"));

    var codes = mock(DiscountCodeRepository.class);
    var today = java.time.LocalDate.parse("2026-11-17");
    var code = new DiscountCode("SAVE", 60, 1, today, today, java.util.Set.of("r"));
    when(codes.findByCode("SAVE")).thenReturn(Optional.of(code));
    service.setDiscountCodes(new DiscountCodes(codes, restaurants));

    var incorrectDiscount = new CreateOrderRequest("Ahmed", "01012345678", null, null, items, null, pin, 25, "SAVE", 60);
    assertThrows(org.springframework.web.server.ResponseStatusException.class, () -> service.create("buyer", incorrectDiscount));
    assertEquals(0, code.used);

    var discounted = new CreateOrderRequest("Ahmed", "01012345678", null, null, items, null, pin, 25, "save", 50);
    assertEquals(25, service.create("buyer", discounted).total());
    assertEquals(1, code.used);
    assertThrows(org.springframework.web.server.ResponseStatusException.class, () -> service.create("buyer", discounted));
    assertEquals(1, code.used);
  }

  @Test void discountRequiresEligibleStoresAndAnActiveCairoDate() {
    var starts = java.time.LocalDate.parse("2026-11-17");
    var ends = starts.plusDays(1);
    var restricted = new DiscountCode("SAVE", 10, 2, starts, ends, java.util.Set.of("r"));
    DiscountCodes.validate(restricted, List.of("r"), starts);
    DiscountCodes.validate(restricted, List.of("r"), ends);
    assertThrows(org.springframework.web.server.ResponseStatusException.class,
      () -> DiscountCodes.validate(restricted, List.of("r", "other"), starts));
    assertThrows(org.springframework.web.server.ResponseStatusException.class,
      () -> DiscountCodes.validate(restricted, List.of("r"), starts.minusDays(1)));
    assertThrows(org.springframework.web.server.ResponseStatusException.class,
      () -> DiscountCodes.validate(restricted, List.of("r"), ends.plusDays(1)));
    DiscountCodes.validate(new DiscountCode("ALL", 10, 1, starts, ends, java.util.Set.of()), List.of("r", "other"), starts);
  }

  private Clock clock(String value) {
    return Clock.fixed(Instant.parse(value), ZoneOffset.UTC);
  }
  private CreateOrderRequest request(String name) {
    return new CreateOrderRequest(name,"01012345678","Customer address","City",List.of(new CreateOrderItemRequest("r","i",1)));
  }

  @ParameterizedTest
  @CsvSource({
    "2026-11-17T01:59:59Z,true", "2026-11-17T02:00:00Z,false",
    "2026-11-17T13:59:59Z,false", "2026-11-17T14:00:00Z,true",
    "2026-11-17T22:00:00Z,true", "2026-07-17T00:59:59Z,true",
    "2026-07-17T01:00:00Z,false", "2026-07-17T12:59:59Z,false",
    "2026-07-17T13:00:00Z,true"
  })
  void respectsCairoBoundariesAndDaylightSaving(String instant, boolean open) {
    assertEquals(open,OrderingHours.isOpen(clock(instant)));
  }

  @Test void rejectsClosedHoursAndBlankNamesBeforeSavingOrNotifying() {
    var repository=mock(OrderRepository.class);
    var restaurants=mock(RestaurantService.class);
    var profiles=mock(AccountRepository.class);
    var areas=mock(DeliveryAreaRepository.class);
    var closed=new OrderService(restaurants,repository,profiles,areas,clock("2026-11-17T02:00:00Z"));
    for (var uid : new String[]{
      null,"buyer"}) {
      assertEquals(OrderingHours.NOTICE,assertThrows(IllegalArgumentException.class,()->closed.create(uid,request("Ahmed"))).getMessage());
    }
    var open=new OrderService(restaurants,repository,profiles,areas,clock("2026-11-17T14:00:00Z"));
    for (var name : new String[]{
      null,"","   ","\t\n","a".repeat(101)})
      assertThrows(IllegalArgumentException.class,()->open.create("buyer",request(name)));
    verifyNoInteractions(repository,restaurants,profiles,areas);
  }

  @Test void savesCheckoutNameForGuestsAndMembersAtOpeningTime() {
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
    var service=new OrderService(restaurants,repository,profiles,areas,clock("2026-11-17T14:00:00Z"));
    for (var uid : new String[]{
      null,"buyer"}) {
      var response=service.create(uid,request("  أحمد علي  "));
      assertEquals("أحمد علي",response.customerName());
      assertEquals(Instant.parse("2026-11-17T14:00:00Z"),response.createdAt());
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

  @Test void savedOrderNameTakesPriorityOverLaterProfileChanges() {
    var profiles=mock(AccountRepository.class);
    var service=new OrderService(mock(RestaurantService.class),mock(OrderRepository.class),profiles,mock(DeliveryAreaRepository.class));
    var order=new OrderEntity(OrderStatus.PLACED,"buyer","phone","address","City",50,18,68,Instant.now());
    order.setCustomerName("Original checkout name");
    assertEquals("Original checkout name",service.toResponse(order).customerName());
    verifyNoInteractions(profiles);
  }
}
