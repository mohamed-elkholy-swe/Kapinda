package com.deliveryapp.order;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import com.deliveryapp.account.*;
import com.deliveryapp.restaurant.RestaurantService;
import java.time.Instant;
import java.util.*;
import org.junit.jupiter.api.Test;

class DeliveryAccessTest {
  private final OrderRepository repository = mock(OrderRepository.class);
  private final DeliveryService service = new DeliveryService(repository, new OrderService(mock(RestaurantService.class), repository, mock(com.deliveryapp.account.AccountRepository.class), mock(DeliveryAreaRepository.class)));
  private OrderEntity order() {
    var order = new OrderEntity(OrderStatus.READY, "customer", "01012345678", "Private address", "City area", 100, 18, 118, Instant.now());
    when(repository.lockById(1L)).thenReturn(Optional.of(order));
    return order;
  }
  @Test void unclaimedOrderIncludesFullDetailsBeforeItIsClaimed() {
    var order = order();
    when(repository.findDeliveryTasks("courier-a")).thenReturn(List.of(order));
    order.setCustomerName("Nour Ahmed");
    order.setNotes("No onions");
    order.setLocationNotes("Ring the bell");
    var before = service.list("courier-a").get(0);
    assertFalse(before.assignedToMe());
    assertEquals("01012345678", before.order().customerPhone());
    assertEquals("Private address", before.order().customerAddress());
    assertEquals("Nour Ahmed", before.order().customerName());
    assertEquals("No onions", before.order().notes());
    assertEquals("Ring the bell", before.order().locationNotes());
    service.claim("courier-a", 1L);
    var after = service.list("courier-a").get(0);
    assertTrue(after.assignedToMe());
    assertEquals("01012345678", after.order().customerPhone());
    assertEquals("Private address", after.order().customerAddress());
  }
  @Test void earlyOrdersAreVisibleButCannotBeClaimedOrUpdated() {
    for (var status : List.of(OrderStatus.PLACED, OrderStatus.ACCEPTED, OrderStatus.PREPARING)) {
      var order = order();
      order.setStatus(status);
      when(repository.findDeliveryTasks("courier-a")).thenReturn(List.of(order));
      when(repository.findAll()).thenReturn(List.of(order));
      var task = service.list("courier-a").get(0);
      assertEquals(status, task.order().status());
      assertFalse(task.canClaim());
      assertFalse(task.canUpdate());
      assertEquals("01012345678", task.order().customerPhone());
      assertEquals(1, service.list("admin", true).size());
      assertThrows(IllegalArgumentException.class, () -> service.claim("courier-a", 1L));
      assertThrows(SecurityException.class, () -> service.update("courier-a", 1L, OrderStatus.OUT_FOR_DELIVERY));
    }
  }
  @Test void secondCourierCannotClaimOrUpdateSomeoneElsesDelivery() {
    var order = order();
    service.claim("courier-a", 1L);
    assertThrows(IllegalArgumentException.class, () -> service.claim("courier-b", 1L));
    assertThrows(SecurityException.class, () -> service.update("courier-b", 1L, OrderStatus.OUT_FOR_DELIVERY));
    assertEquals("courier-a", order.getDeliveryPersonUid());
    assertEquals(OrderStatus.READY, order.getStatus());
  }
  @Test void courierCannotSkipOrReverseDeliverySteps() {
    var order = order();
    service.claim("courier-a", 1L);
    assertThrows(IllegalArgumentException.class, () -> service.update("courier-a", 1L, OrderStatus.DELIVERED));
    service.update("courier-a", 1L, OrderStatus.OUT_FOR_DELIVERY);
    assertThrows(IllegalArgumentException.class, () -> service.update("courier-a", 1L, OrderStatus.READY));
    service.update("courier-a", 1L, OrderStatus.DELIVERED);
    assertEquals(OrderStatus.DELIVERED, order.getStatus());
  }
  @Test void ordinaryCustomerCannotReadOrClaimDeliveryQueue() {
    var accounts = mock(AccountService.class);
    var delivery = mock(DeliveryService.class);
    var user = new AuthenticatedUser("customer", "customer@example.test");
    doThrow(new SecurityException("Access denied")).when(accounts).requireRole(user, AccountRole.DELIVERY);
    var controller = new DeliveryController(accounts, delivery);
    assertThrows(SecurityException.class, () -> controller.list(user));
    assertThrows(SecurityException.class, () -> controller.all(user));
    assertThrows(SecurityException.class, () -> controller.claim(user, 1L));
    verifyNoInteractions(delivery);
  }
  @Test void allOrdersRouteUsesScopedCourierQueueAndKeepsCompletedContactDetails() {
    var order = order();
    order.setLocationNotes("Private access instructions");
    order.assignDeliveryPerson("courier-a");
    when(repository.findDeliveryTasks("courier-a")).thenReturn(List.of(order));
    assertTrue(service.listAll("courier-b", false).isEmpty());
    verify(repository, never()).findAll();
    assertEquals("Private access instructions", service.listAll("courier-a", false).get(0).order().locationNotes());

    order.setStatus(OrderStatus.DELIVERED);
    var completed = service.listAll("courier-a", false).get(0).order();
    assertEquals("01012345678", completed.customerPhone());
    assertEquals("Private address", completed.customerAddress());
    assertEquals("Private access instructions", completed.locationNotes());
  }

  @Test void courierMustCompleteProfileBeforeClaiming() {
    var accounts = mock(AccountService.class);
    var delivery = mock(DeliveryService.class);
    var user = new AuthenticatedUser("courier-a", "courier@example.test");
    var account = new AccountEntity(user.uid(), user.email(), AccountRole.DELIVERY, AccountStatus.ACTIVE);
    when(accounts.requireRole(user, AccountRole.DELIVERY)).thenReturn(account);
    var controller = new DeliveryController(accounts, delivery);
    account.updateProfile("Courier Name", "");
    assertThrows(IllegalArgumentException.class, () -> controller.claim(user, 1L));
    account.updateProfile("", "01012345678");
    assertThrows(IllegalArgumentException.class, () -> controller.claim(user, 1L));
    verifyNoInteractions(delivery);
    account.updateProfile("Courier Name", "01012345678");
    controller.claim(user, 1L);
    verify(delivery).claim(user.uid(), 1L);
  }
  @Test void supervisorsSeeAndUpdateAnotherCouriersDeliveryWithoutTakingOwnership() {
    var order = order();
    order.assignDeliveryPerson("courier-a");
    when(repository.findAll()).thenReturn(List.of(order));
    var task = service.list("administrator", true).get(0);
    assertFalse(task.assignedToMe());
    assertTrue(task.assignedToOther());
    assertTrue(task.canUpdate());
    assertFalse(task.canClaim());
    assertEquals("01012345678", task.order().customerPhone());
    service.update("administrator", 1L, OrderStatus.OUT_FOR_DELIVERY, true);
    assertEquals(OrderStatus.OUT_FOR_DELIVERY, order.getStatus());
    assertEquals("courier-a", order.getDeliveryPersonUid());
  }
  @Test void controllerDerivesSupervisorAccessFromBothAdministratorRoles() {
    var accountsRepository = mock(AccountRepository.class);
    var accounts = new AccountService(accountsRepository, "");
    var delivery = mock(DeliveryService.class);
    var actor = new AuthenticatedUser("staff", "staff@example.test");
    for (var role : List.of(AccountRole.ADMIN, AccountRole.SUB_ADMIN)) {
      when(accountsRepository.findById("staff")).thenReturn(Optional.of(new AccountEntity("staff", "staff@example.test", role, AccountStatus.ACTIVE)));
      new DeliveryController(accounts, delivery).list(actor);
      new DeliveryController(accounts, delivery).all(actor);
    }
    verify(delivery, times(2)).list("staff", true);
    verify(delivery, times(2)).listAll("staff", true);
  }
}
