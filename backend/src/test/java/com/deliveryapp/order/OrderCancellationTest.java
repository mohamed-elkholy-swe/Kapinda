package com.deliveryapp.order;

import com.deliveryapp.account.AccountEntity;
import com.deliveryapp.account.AccountRepository;
import com.deliveryapp.account.AccountRole;
import com.deliveryapp.account.AccountService;
import com.deliveryapp.account.AccountStatus;
import com.deliveryapp.account.AuthenticatedUser;
import com.deliveryapp.notification.NotificationService;
import com.deliveryapp.restaurant.RestaurantService;
import com.deliveryapp.shared.ApiExceptionHandler;
import java.time.Instant;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class OrderCancellationTest {
  private final OrderRepository repository = mock(OrderRepository.class);
  private final AccountService accounts = mock(AccountService.class);
  private final NotificationService notifications = mock(NotificationService.class);
  private final OrderService orders = new OrderService(mock(RestaurantService.class), repository,
    mock(AccountRepository.class), mock(DeliveryAreaRepository.class));

  @Test void adminApiAcceptsAnOptionalReasonAndRejectsOversizedText() throws Exception {
    var admin = actor(AccountRole.ADMIN);
    var order = order(OrderStatus.PREPARING);
    var mvc = MockMvcBuilders.standaloneSetup(new AdminOrderController(orders, accounts))
      .setControllerAdvice(new ApiExceptionHandler()).build();
    String path = "/api/admin/orders/1/cancel";
    mvc.perform(post(path).requestAttr("authenticatedUser", admin).contentType("application/json")
        .content("{\"reason\":\"" + "a".repeat(501) + "\"}"))
      .andExpect(status().isBadRequest());
    assertEquals(OrderStatus.PREPARING, order.getStatus());

    mvc.perform(post(path).requestAttr("authenticatedUser", admin)).andExpect(status().isNoContent());
    assertEquals(OrderStatus.CANCELLED, order.getStatus());
    assertNull(orders.findByIdForCustomer("buyer", "1").cancellationReason());
  }

  @Test void restaurantCanCancelItsOrderBeforePickupAndOnlyTheFirstReasonIsSaved() throws Exception {
    var restaurant = actor(AccountRole.RESTAURANT);
    var order = order(OrderStatus.READY);
    var controller = new RestaurantOrdersController(accounts, repository, orders);
    order.addItem(new OrderItemEntity("other", "Other", "i", "Item", 1, 50, 50));
    assertThrows(SecurityException.class, () -> controller.cancel(restaurant, 1L, null));
    order.addItem(new OrderItemEntity("mine", "Mine", "i", "Item", 1, 50, 50));
    order.setStatus(OrderStatus.OUT_FOR_DELIVERY);
    assertThrows(ResponseStatusException.class, () -> controller.cancel(restaurant, 1L, null));
    order.setStatus(OrderStatus.READY);

    MockMvcBuilders.standaloneSetup(controller).setControllerAdvice(new ApiExceptionHandler()).build()
      .perform(post("/api/restaurant-workspace/orders/1/cancel").requestAttr("authenticatedUser", restaurant)
        .contentType("application/json").content("{\"reason\":\"  The kitchen closed early.  \"}"))
      .andExpect(status().isNoContent());
    controller.cancel(restaurant, 1L, new CancelOrderRequest("A different reason"));
    var customerOrder = orders.findByIdForCustomer("buyer", "1");
    assertEquals(OrderStatus.CANCELLED, customerOrder.status());
    assertEquals("The kitchen closed early.", customerOrder.cancellationReason());
    verify(notifications).record(order, restaurant.uid());
    order.setStatus(OrderStatus.PREPARING);
    assertNull(orders.toResponse(order).cancellationReason());
  }

  @Test void onlyTheAssignedCourierCanCancelAnOngoingDelivery() throws Exception {
    var courier = actor(AccountRole.DELIVERY);
    var order = order(OrderStatus.OUT_FOR_DELIVERY);
    var controller = new DeliveryController(accounts, new DeliveryService(repository, orders));
    order.assignDeliveryPerson("another-courier");
    var mvc = MockMvcBuilders.standaloneSetup(controller).setControllerAdvice(new ApiExceptionHandler()).build();
    String path = "/api/delivery/orders/1/cancel";
    mvc.perform(post(path).requestAttr("authenticatedUser", courier)).andExpect(status().isForbidden());
    order.assignDeliveryPerson(courier.uid());
    mvc.perform(post(path).requestAttr("authenticatedUser", courier).contentType("application/json")
        .content("{\"reason\":\"Could not reach the customer.\"}"))
      .andExpect(status().isNoContent());
    assertEquals(OrderStatus.CANCELLED, order.getStatus());
    assertEquals("Could not reach the customer.", order.getCancellationReason());
    verify(notifications).record(order, courier.uid());
  }

  private OrderEntity order(OrderStatus status) {
    var order = new OrderEntity(status, "buyer", "phone", "address", "City", 50, 18, 68, Instant.EPOCH);
    when(repository.lockById(1L)).thenReturn(Optional.of(order));
    when(repository.findById(1L)).thenReturn(Optional.of(order));
    orders.setNotifications(notifications);
    return order;
  }

  private AuthenticatedUser actor(AccountRole role) {
    var user = new AuthenticatedUser("staff", "staff@example.test");
    var account = new AccountEntity(user.uid(), user.email(), role, AccountStatus.ACTIVE);
    if (role == AccountRole.RESTAURANT) account.assignAccess(role, Set.of("mine"));
    when(accounts.requireRole(user, role)).thenReturn(account);
    return user;
  }
}
