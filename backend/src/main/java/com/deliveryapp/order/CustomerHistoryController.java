package com.deliveryapp.order;

import com.deliveryapp.account.*;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/account/me/orders")
public class CustomerHistoryController {
  private final AccountService accounts;
  private final OrderService orders;
  public CustomerHistoryController(AccountService accounts, OrderService orders) {
    this.accounts = accounts;
    this.orders = orders;
  }
  public record History(String accountUid, List<OrderResponse> orders) {}
  @GetMapping("/favorites")
  @org.springframework.transaction.annotation.Transactional(readOnly = true)
  public java.util.Set<String> favorites(@RequestAttribute AuthenticatedUser authenticatedUser, jakarta.servlet.http.HttpServletResponse response) {
    response.setHeader("Cache-Control", "no-store, private");
    return java.util.Set.copyOf(accounts.requireShoppingAccess(authenticatedUser).getOrderFavorites());
  }
  @PutMapping("/favorites/{id}")
  @org.springframework.transaction.annotation.Transactional
  public java.util.Set<String> saveFavorite(@RequestAttribute AuthenticatedUser authenticatedUser, @PathVariable String id, @RequestParam boolean saved) {
    var account = accounts.requireShoppingAccess(authenticatedUser);
    var order = orders.findByIdForCustomer(authenticatedUser.uid(), id);
    if (saved) account.getOrderFavorites().add(order.id());
    else account.getOrderFavorites().remove(order.id());
    return java.util.Set.copyOf(account.getOrderFavorites());
  }
  @GetMapping
  public History history(@RequestAttribute AuthenticatedUser authenticatedUser, jakarta.servlet.http.HttpServletResponse response) {
    accounts.requireShoppingAccess(authenticatedUser);
    response.setHeader("Cache-Control", "no-store, private");
    return new History(authenticatedUser.uid(), orders.findAllForCustomer(authenticatedUser.uid()));
  }
}
