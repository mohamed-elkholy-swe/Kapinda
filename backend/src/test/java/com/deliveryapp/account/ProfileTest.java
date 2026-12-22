package com.deliveryapp.account;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import jakarta.validation.Validation;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class ProfileTest {
  @Test
  void profileUpdateUsesTheSignInPhoneAndPreservesIdentityEmailAndRole() {
    AccountRepository repository = mock(AccountRepository.class);
    AccountEntity original = new AccountEntity("customer-a", "a@example.test", AccountRole.CUSTOMER, AccountStatus.ACTIVE);
    when(repository.findByUid("customer-a")).thenReturn(Optional.of(original));
    when(repository.save(original)).thenReturn(original);
    AccountEntity saved = new AccountService(repository, "").updateProfile(
      new AuthenticatedUser("customer-a", "a@example.test", "+201012345678"),
      new UpdateProfileRequest("  Local customer  ", "01087654321"));
    assertEquals("Local customer", saved.getDisplayName());
    assertEquals("+201012345678", saved.getPhoneNumber());
    assertEquals("customer-a", saved.getUid());
    assertEquals("a@example.test", saved.getEmail());
    assertEquals(AccountRole.CUSTOMER, saved.getRole());
    verify(repository).findByUid("customer-a");
  }

  @Test
  void existingPhoneAccountLoadsItsVerifiedNumberInPlaceOfAnOldContactNumber() {
    AccountRepository repository = mock(AccountRepository.class);
    var user = new AuthenticatedUser("customer-a", "a@example.test", "+201012345678");
    var account = new AccountEntity(user.uid(), user.email(), AccountRole.CUSTOMER, AccountStatus.ACTIVE);
    account.updateProfile("Local customer", "01087654321");
    when(repository.findById(user.uid())).thenReturn(Optional.of(account));

    var loaded = new AccountService(repository, "").getOrCreate(user);
    assertEquals("+201012345678", loaded.getPhoneNumber());
    assertEquals("Local customer", loaded.getDisplayName());
  }

  @Test
  void profileRejectsBlankNamesAndInvalidPhoneNumbers() {
    try (var factory = Validation.buildDefaultValidatorFactory()) {
      var validator = factory.getValidator();
      assertFalse(validator.validate(new UpdateProfileRequest(" ", "01012345678")).isEmpty());
      assertFalse(validator.validate(new UpdateProfileRequest("Customer", "abc")).isEmpty());
      assertTrue(validator.validate(new UpdateProfileRequest("Customer", "+20 1012345678")).isEmpty());
      assertTrue(validator.validate(new UpdateProfileRequest("Customer", null)).isEmpty());
    }
  }

  @Test
  void inactiveAccountCannotChangeProfile() {
    AccountRepository repository = mock(AccountRepository.class);
    AccountEntity account = new AccountEntity("customer-a", "a@example.test", AccountRole.CUSTOMER, AccountStatus.REJECTED);
    when(repository.findByUid("customer-a")).thenReturn(Optional.of(account));
    assertThrows(SecurityException.class, () -> new AccountService(repository, "").updateProfile(
      new AuthenticatedUser("customer-a", "a@example.test"), new UpdateProfileRequest("Customer", "01012345678")));
    verify(repository, never()).save(any());
    assertNull(account.getDisplayName());
  }

  @Test
  void removingAnAccountClearsProfileAndPreventsAccessWithTheSameIdentity() {
    AccountRepository repository = mock(AccountRepository.class);
    var user = new AuthenticatedUser("customer-a", "a@example.test", "+201012345678");
    var account = new AccountEntity(user.uid(), user.email(), AccountRole.CUSTOMER, AccountStatus.ACTIVE);
    account.updateProfile("Local customer", "01012345678");
    account.getFavorites().add("restaurant");
    account.getOrderFavorites().add("order");
    when(repository.findByUid(user.uid())).thenReturn(Optional.of(account));
    when(repository.findById(user.uid())).thenReturn(Optional.of(account));
    var service = new AccountService(repository, "");

    service.remove(user);
    service.remove(user);

    assertEquals(AccountStatus.REMOVED, service.getOrCreate(user).getStatus());
    assertEquals("", account.getEmail());
    assertNull(account.getDisplayName());
    assertNull(account.getPhoneNumber());
    assertTrue(account.getFavorites().isEmpty());
    assertTrue(account.getOrderFavorites().isEmpty());
    assertThrows(SecurityException.class, () -> service.requireActive(user));
    assertThrows(SecurityException.class, () -> service.updateProfile(user, new UpdateProfileRequest("Customer", "01012345678")));
  }
}
