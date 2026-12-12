package com.deliveryapp.account;

import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class SavedLocationsTest {
  private final AccountRepository repository = mock(AccountRepository.class);
  private final SavedLocationsController controller = new SavedLocationsController(repository);

  @Test
  void supportsMultiplePlacesWithOneDefaultAndClearsThemOnAccountRemoval() {
    var user = new AuthenticatedUser("owner", "owner@example.com");
    var account = active(user);
    var home = controller.add(user, new SavedLocationsController.Change(" Home ", 30.19, 31.13, null));
    var work = controller.add(user, new SavedLocationsController.Change("Work", 30.20, 31.14, "Second floor"));
    assertTrue(home.isDefault());
    assertFalse(work.isDefault());
    assertEquals("Home", home.label());
    assertEquals("", home.address());

    var updated = controller.update(user, home.id(),
      new SavedLocationsController.Change("Apartment", 30.19, 31.13, "Third floor"));
    assertEquals("Apartment", updated.getFirst().label());
    assertTrue(updated.getFirst().isDefault());
    assertEquals(work.id(), controller.makeDefault(user, work.id()).getFirst().id());

    assertEquals(1, controller.remove(user, work.id()).size());
    assertFalse(controller.list(user).getFirst().isDefault());
    account.remove();
    assertTrue(account.savedLocations().isEmpty());
    assertNull(account.defaultLocationId());
    assertThrows(SecurityException.class, () -> controller.list(user));
  }

  @Test
  void cannotEditOrDeleteAnotherAccountsLocation() {
    var owner = new AuthenticatedUser("owner", "owner@example.com");
    var other = new AuthenticatedUser("other", "other@example.com");
    active(owner);
    active(other);
    var place = new SavedLocationsController.Change("Home", 30.19, 31.13, null);
    var saved = controller.add(owner, place);

    assertThrows(ResponseStatusException.class, () -> controller.update(other, saved.id(), place));
    assertThrows(ResponseStatusException.class, () -> controller.makeDefault(other, saved.id()));
    assertTrue(controller.remove(other, saved.id()).isEmpty());
    assertEquals(saved.id(), controller.list(owner).getFirst().id());
  }

  private AccountEntity active(AuthenticatedUser user) {
    var account = new AccountEntity(user.uid(), user.email(), AccountRole.CUSTOMER, AccountStatus.ACTIVE);
    when(repository.findById(user.uid())).thenReturn(Optional.of(account));
    when(repository.findByUid(user.uid())).thenReturn(Optional.of(account));
    return account;
  }
}
