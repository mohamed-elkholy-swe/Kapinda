package com.deliveryapp.order;

import com.deliveryapp.account.AccountRole;
import com.deliveryapp.account.AccountService;
import com.deliveryapp.account.AuthenticatedUser;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
class DiscountCodeController {
  private final DiscountCodes discounts;
  private final AccountService accounts;

  DiscountCodeController(DiscountCodes discounts, AccountService accounts) {
    this.discounts = discounts;
    this.accounts = accounts;
  }

  @GetMapping("/api/admin/discount-codes")
  List<DiscountCodes.Details> list(@RequestAttribute AuthenticatedUser authenticatedUser) {
    accounts.requireRole(authenticatedUser, AccountRole.ADMIN);
    return discounts.list();
  }

  @PostMapping("/api/admin/discount-codes")
  @ResponseStatus(HttpStatus.CREATED)
  DiscountCodes.Details create(@RequestAttribute AuthenticatedUser authenticatedUser, @Valid @RequestBody DiscountCodes.Create request) {
    accounts.requireRole(authenticatedUser, AccountRole.ADMIN);
    return discounts.create(request);
  }

  @PostMapping("/api/orders/discount-code")
  DiscountCodes.Preview preview(@RequestAttribute AuthenticatedUser authenticatedUser, @Valid @RequestBody DiscountCodes.Check request) {
    accounts.requireShoppingAccess(authenticatedUser);
    return discounts.preview(request);
  }
}
