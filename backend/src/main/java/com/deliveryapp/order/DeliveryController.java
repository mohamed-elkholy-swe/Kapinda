package com.deliveryapp.order;

import com.deliveryapp.account.*;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/delivery/orders")
public class DeliveryController {
  private final AccountService accounts;
  private final DeliveryService delivery;
  public DeliveryController(AccountService accounts, DeliveryService delivery) {
    this.accounts = accounts;
    this.delivery = delivery;
  }
  @GetMapping
  public List<DeliveryService.Task> list(@RequestAttribute AuthenticatedUser authenticatedUser) {
    var account = accounts.requireRole(authenticatedUser, AccountRole.DELIVERY);
    return delivery.list(authenticatedUser.uid(), account.getRole().isAdministrator());
  }
  @GetMapping("/all")
  public List<DeliveryService.Task> all(@RequestAttribute AuthenticatedUser authenticatedUser) {
    var account = accounts.requireRole(authenticatedUser, AccountRole.DELIVERY);
    return delivery.listAll(authenticatedUser.uid(), account.getRole().isAdministrator());
  }
  @PostMapping("/{id}/claim")
  @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
  public void claim(@RequestAttribute AuthenticatedUser authenticatedUser, @PathVariable Long id) {
    var account = accounts.requireRole(authenticatedUser, AccountRole.DELIVERY);
    if (account.getRole() == AccountRole.DELIVERY
        && (account.getDisplayName() == null || account.getDisplayName().isBlank()
          || account.getPhoneNumber() == null || account.getPhoneNumber().replaceAll("[^0-9]", "").length() < 10)) {
      throw new IllegalArgumentException("Complete your name and phone number before taking an order.");
    }
    delivery.claim(authenticatedUser.uid(), id);
  }
  @PutMapping("/{id}/status")
  @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
  public void status(@RequestAttribute AuthenticatedUser authenticatedUser, @PathVariable Long id, @RequestParam OrderStatus status) {
    var account = accounts.requireRole(authenticatedUser, AccountRole.DELIVERY);
    delivery.update(authenticatedUser.uid(), id, status, account.getRole().isAdministrator());
  }

  @PostMapping("/{id}/cancel")
  @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
  public void cancel(@RequestAttribute("authenticatedUser") AuthenticatedUser user, @PathVariable Long id,
      @Valid @RequestBody(required = false) CancelOrderRequest request) {
    var account = accounts.requireRole(user, AccountRole.DELIVERY);
    if (account.getRole() == AccountRole.SUB_ADMIN) throw new SecurityException("This role cannot cancel orders.");
    delivery.cancel(user.uid(), id, request == null ? null : request.reason(), account.getRole().isAdministrator());
  }
}
