package com.deliveryapp.order;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import com.deliveryapp.account.*;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
class LaunchOrdersTest {
  private final OrderService orders = mock(OrderService.class);
  private final AccountRepository accounts = mock(AccountRepository.class);
  private final AuthenticatedUser user = new AuthenticatedUser("tester", "tester@example.com");
  private final OrderController controller = new OrderController(orders, new AccountService(accounts, ""));
  @Test void guestsCanOrderWithoutALaunchDateRestriction() {
    controller.create(null, null);
    verify(orders).create(null, null);
    verifyNoInteractions(accounts);
  }
  @Test void activeAccountsCanOrder() {
    for (var role : AccountRole.values()) {
      when(accounts.findById(user.uid())).thenReturn(Optional.of(new AccountEntity(user.uid(), user.email(), role, AccountStatus.ACTIVE)));
      if (role == AccountRole.DELIVERY || role == AccountRole.RESTAURANT) {
        assertThrows(SecurityException.class, () -> controller.create(user, null));
        assertThrows(SecurityException.class, () -> controller.quote(user, null));
        assertThrows(SecurityException.class, () -> controller.history(user));
      } else {
        controller.create(user, null);
      }
    }
    verify(orders, times(AccountRole.values().length - 2)).create(user.uid(), null);
  }
  @Test void inactiveAccountsStillCannotOrder() {
    when(accounts.findById(user.uid())).thenReturn(Optional.empty());
    assertThrows(SecurityException.class, () -> controller.create(user, null));
    verifyNoInteractions(orders);
  }

  @Test void phoneAccountOrdersUseTheVerifiedNumberAndKeepTheOtherCheckoutDetails() {
    var customer = new AuthenticatedUser("buyer", "", "+201012345678");
    when(accounts.findById(customer.uid())).thenReturn(Optional.of(
      new AccountEntity(customer.uid(), customer.email(), AccountRole.CUSTOMER, AccountStatus.ACTIVE)));
    var pin = new DeliveryRouting.Pin(30.19, 31.13);
    var request = new CreateOrderRequest("Buyer", "01087654321", "Street 12, second floor", null,
      List.of(), "Call on arrival", pin, 25, "DELIVERY", 5, "Blue gate", 10);

    controller.create(customer, request);

    verify(orders).create(customer.uid(), new CreateOrderRequest("Buyer", "+201012345678",
      "Street 12, second floor", null, List.of(), "Call on arrival", pin, 25, "DELIVERY", 5, "Blue gate", 10));
  }
}
