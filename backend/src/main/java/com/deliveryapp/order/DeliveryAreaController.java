package com.deliveryapp.order;

import java.util.List;
import com.deliveryapp.account.AccountRole;
import com.deliveryapp.account.AccountService;
import com.deliveryapp.account.AuthenticatedUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class DeliveryAreaController {
  private final DeliveryAreaRepository areas;
  private final AccountService accounts;

  public DeliveryAreaController(DeliveryAreaRepository areas, AccountService accounts) {
    this.areas = areas;
    this.accounts = accounts;
  }

  @GetMapping("/api/delivery-areas")
  public List<DeliveryArea> list() {
    return areas.findAllByOrderByIdAsc();
  }

  public record UpdateArea(@NotBlank @Size(max = 80) String name, @NotNull @PositiveOrZero @Max(999999) Integer fee) {}

  @PutMapping("/api/admin/delivery-areas/{id}")
  @Transactional
  public DeliveryArea update(@RequestAttribute AuthenticatedUser authenticatedUser, @PathVariable int id,
                             @Valid @RequestBody UpdateArea request) {
    accounts.requireRole(authenticatedUser, AccountRole.ADMIN);
    var area = areas.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    String name = request.name().trim();
    if (areas.existsByNameAndIdNot(name, id)) {
      throw new ResponseStatusException(HttpStatus.CONFLICT, "A delivery area already has this name");
    }
    area.update(name, request.fee());
    return area;
  }
}
