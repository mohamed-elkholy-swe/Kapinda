package com.deliveryapp.order;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RequestAttribute;
import com.deliveryapp.account.AccountService;
import com.deliveryapp.account.AuthenticatedUser;

@RestController
@RequestMapping("/api/orders")
public class OrderController {
  private final OrderService orderService;
  private final AccountService accountService;

  public OrderController(OrderService orderService, AccountService accountService) {
    this.orderService = orderService;
    this.accountService = accountService;
  }

  @PostMapping("/delivery-quote")
  public DeliveryRouting.Quote quote(@RequestAttribute AuthenticatedUser authenticatedUser,
      @Valid @RequestBody DeliveryRouting.Request request) {
    accountService.requireShoppingAccess(authenticatedUser);
    return orderService.quote(request);
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public OrderResponse create(@RequestAttribute(required = false) AuthenticatedUser authenticatedUser, @Valid @RequestBody CreateOrderRequest request) {
    if (authenticatedUser == null) return orderService.create(null, request);
    accountService.requireShoppingAccess(authenticatedUser);
    String phone = authenticatedUser.verifiedPhone();
    return orderService.create(authenticatedUser.uid(), phone == null ? request : request.withCustomerPhone(phone));
  }

  @GetMapping("/{id}")
  public OrderResponse findById(@RequestAttribute AuthenticatedUser authenticatedUser, @PathVariable String id) {
    accountService.requireShoppingAccess(authenticatedUser);
    return orderService.findByIdForCustomer(authenticatedUser.uid(), id);
  }

  @GetMapping
  public java.util.List<OrderResponse> history(@RequestAttribute AuthenticatedUser authenticatedUser) {
    accountService.requireShoppingAccess(authenticatedUser);
    return orderService.findAllForCustomer(authenticatedUser.uid());
  }
}
