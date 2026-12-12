package com.deliveryapp.order;

import com.deliveryapp.account.*;
import org.junit.jupiter.api.Test;
import jakarta.servlet.http.HttpServletResponse;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class OrderFavoritesTest {
  @Test void favoritesAreAccountSpecificAndCanBeRemoved() {
    var accounts = mock(AccountService.class);
    var orders = mock(OrderService.class);
    var google = new AuthenticatedUser("google", "buyer@gmail.com");
    var whatsapp = new AuthenticatedUser("whatsapp", "", "+201012345678");
    var g = new AccountEntity(google.uid(), google.email(), AccountRole.CUSTOMER, AccountStatus.ACTIVE);
    var w = new AccountEntity(whatsapp.uid(), "", AccountRole.CUSTOMER, AccountStatus.ACTIVE);
    g.updateProfile("Buyer", "+201012345678");
    w.updateProfile("Buyer", "+201012345678");
    when(accounts.requireShoppingAccess(google)).thenReturn(g);
    when(accounts.requireShoppingAccess(whatsapp)).thenReturn(w);
    var order = new OrderResponse("42", OrderStatus.DELIVERED, "", "", "", java.util.List.of(), 0, 0, 0, java.time.Instant.EPOCH);

    when(orders.findByIdForCustomer("google", "42")).thenReturn(order);
    when(orders.findByIdForCustomer("whatsapp", "42")).thenThrow(new OrderNotFoundException("42"));
    var controller = new CustomerHistoryController(accounts, orders);
    var response = mock(HttpServletResponse.class);
    assertTrue(controller.saveFavorite(google, "42", true).contains("42"));
    assertEquals(1, controller.saveFavorite(google, "42", true).size());
    assertTrue(controller.favorites(whatsapp, response).isEmpty());
    assertThrows(OrderNotFoundException.class, () -> controller.saveFavorite(whatsapp, "42", true));
    assertTrue(controller.saveFavorite(google, "42", false).isEmpty());
  }
}
