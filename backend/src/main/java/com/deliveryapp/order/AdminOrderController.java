package com.deliveryapp.order;

import com.deliveryapp.account.AccountRole;
import com.deliveryapp.account.AccountService;
import com.deliveryapp.account.AuthenticatedUser;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/orders")
public class AdminOrderController {
  private final OrderService orderService;
  private final AccountService accountService;

  public AdminOrderController(OrderService orderService, AccountService accountService) {
    this.orderService = orderService;
    this.accountService = accountService;
  }

  @GetMapping
  public List<OrderResponse> findAll(@RequestAttribute AuthenticatedUser authenticatedUser) {
    accountService.requireRole(authenticatedUser, AccountRole.ADMIN);
    return orderService.findAll();
  }

  @PutMapping("/{id}/status")
  public OrderResponse updateStatus(
    @RequestAttribute AuthenticatedUser authenticatedUser,
    @PathVariable String id,
    @RequestParam OrderStatus status
  ) {
    requireStatusAdmin(authenticatedUser);
    return orderService.updateStatus(id, status, authenticatedUser.uid());
  }

  @PostMapping("/{id}/cancel")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void cancel(@RequestAttribute AuthenticatedUser authenticatedUser, @PathVariable String id,
      @Valid @RequestBody(required = false) CancelOrderRequest request) {
    requireStatusAdmin(authenticatedUser);
    orderService.cancel(id, request == null ? null : request.reason(), authenticatedUser.uid());
  }

  private void requireStatusAdmin(AuthenticatedUser authenticatedUser) {
    var account = accountService.requireRole(authenticatedUser, AccountRole.ADMIN);
    if (account.getRole() != AccountRole.ADMIN) {
      throw new SecurityException("Only an admin can override order statuses.");
    }
  }
}
