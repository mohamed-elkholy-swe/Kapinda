package com.deliveryapp.account;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/account/me/locations")
public class SavedLocationsController {
  record Change(@NotBlank @Size(max = 80) String label, @NotNull Double lat,
      @NotNull Double lng, @Size(max = 255) String address) {
    SavedLocation location() {
      if (!Double.isFinite(lat) || Math.abs(lat) > 85 || !Double.isFinite(lng) || Math.abs(lng) > 180) {
        throw new IllegalArgumentException("Choose a valid map pin.");
      }
      return new SavedLocation(label.strip(), lat, lng, address == null ? "" : address.strip());
    }
  }

  record Location(String id, String label, double lat, double lng, String address, boolean isDefault) {}

  private final AccountRepository accounts;

  public SavedLocationsController(AccountRepository accounts) {
    this.accounts = accounts;
  }

  @GetMapping
  @Transactional(readOnly = true)
  public List<Location> list(@RequestAttribute AuthenticatedUser authenticatedUser) {
    return locations(active(accounts.findById(authenticatedUser.uid()).orElse(null)));
  }

  @PostMapping
  @Transactional
  public Location add(@RequestAttribute AuthenticatedUser authenticatedUser, @Valid @RequestBody Change change) {
    var account = lock(authenticatedUser);
    if (account.savedLocations().size() >= 30) {
      throw new ResponseStatusException(HttpStatus.CONFLICT,
        "احذف موقعًا محفوظًا قبل إضافة موقع آخر. / Remove a saved location before adding another.");
    }
    String id = UUID.randomUUID().toString();
    account.savedLocations().put(id, change.location());
    if (account.defaultLocationId() == null) account.setDefaultLocationId(id);
    return location(account, id);
  }

  @PutMapping("/{id}")
  @Transactional
  public List<Location> update(@RequestAttribute AuthenticatedUser authenticatedUser,
      @PathVariable String id, @Valid @RequestBody Change change) {
    var account = lock(authenticatedUser);
    requireLocation(account, id);
    account.savedLocations().put(id, change.location());
    return locations(account);
  }

  @PutMapping("/{id}/default")
  @Transactional
  public List<Location> makeDefault(@RequestAttribute AuthenticatedUser authenticatedUser, @PathVariable String id) {
    var account = lock(authenticatedUser);
    requireLocation(account, id);
    account.setDefaultLocationId(id);
    return locations(account);
  }

  @DeleteMapping("/{id}")
  @Transactional
  public List<Location> remove(@RequestAttribute AuthenticatedUser authenticatedUser, @PathVariable String id) {
    var account = lock(authenticatedUser);
    account.savedLocations().remove(id);
    if (id.equals(account.defaultLocationId())) account.setDefaultLocationId(null);
    return locations(account);
  }

  private AccountEntity lock(AuthenticatedUser user) {
    return active(accounts.findByUid(user.uid()).orElse(null));
  }

  private static AccountEntity active(AccountEntity account) {
    if (account == null || account.getStatus() != AccountStatus.ACTIVE) throw new SecurityException("Access denied");
    return account;
  }

  private static void requireLocation(AccountEntity account, String id) {
    if (!account.savedLocations().containsKey(id)) {
      throw new ResponseStatusException(HttpStatus.NOT_FOUND, "الموقع المحفوظ غير موجود. / Saved location not found.");
    }
  }

  private static List<Location> locations(AccountEntity account) {
    return account.savedLocations().keySet().stream().map(id -> location(account, id))
      .sorted(Comparator.comparing(Location::isDefault).reversed().thenComparing(Location::label)
        .thenComparing(Location::id))
      .toList();
  }

  private static Location location(AccountEntity account, String id) {
    var location = account.savedLocations().get(id);
    return new Location(id, location.label(), location.latitude(), location.longitude(),
      location.address(), id.equals(account.defaultLocationId()));
  }
}
