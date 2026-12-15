package com.deliveryapp.order;

import com.deliveryapp.account.AccountRole;
import com.deliveryapp.account.AccountService;
import com.deliveryapp.account.AuthenticatedUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
class ServiceFees {
  enum Mode { FREE, FIXED, PERCENTAGE }

  record Settings(@NotNull Mode mode, @NotNull @PositiveOrZero Integer amount) {
    int fee(int discountedItemsSubtotal) {
      return switch (mode) {
        case FREE -> 0;
        case FIXED -> amount;
        case PERCENTAGE -> Math.toIntExact(((long) discountedItemsSubtotal * amount + 50) / 100);
      };
    }
  }

  private final JdbcTemplate jdbc;
  private final AccountService accounts;

  ServiceFees(JdbcTemplate jdbc, AccountService accounts) {
    this.jdbc = jdbc;
    this.accounts = accounts;
  }

  @GetMapping("/api/service-fee")
  Settings settings() {
    return jdbc.queryForObject("SELECT mode, amount FROM service_fee_settings WHERE id = 1",
      (row, number) -> new Settings(Mode.valueOf(row.getString("mode")), row.getInt("amount")));
  }

  @PutMapping("/api/admin/service-fee")
  Settings update(@RequestAttribute("authenticatedUser") AuthenticatedUser user, @Valid @RequestBody Settings request) {
    accounts.requireRole(user, AccountRole.ADMIN);
    int amount = request.mode() == Mode.FREE ? 0 : request.amount();
    if (request.mode() == Mode.PERCENTAGE && amount > 100) {
      throw new IllegalArgumentException("The service fee percentage must be between 0 and 100.");
    }
    jdbc.update("UPDATE service_fee_settings SET mode = ?, amount = ? WHERE id = 1", request.mode().name(), amount);
    return new Settings(request.mode(), amount);
  }
}
