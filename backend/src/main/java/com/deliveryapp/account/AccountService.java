package com.deliveryapp.account;

import com.deliveryapp.auth.PhoneIdentity;
import java.util.Arrays;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AccountService {
  private final AccountRepository repository;
  private final Set<String> adminPhoneUids;

  public AccountService(AccountRepository repository, @Value("${delivery.admin-phones:}") String adminPhones) {
    this.repository = repository;
    this.adminPhoneUids = Arrays.stream(adminPhones.split(",")).map(String::trim)
      .filter(value -> !value.isBlank()).map(PhoneIdentity::uid).collect(Collectors.toUnmodifiableSet());
  }

  @Transactional
  public AccountEntity getOrCreate(AuthenticatedUser user) {
    boolean bootstrapAdmin = user.verifiedPhone() != null && adminPhoneUids.contains(user.uid())
      && user.uid().equals(PhoneIdentity.uid(user.verifiedPhone()));
    var existing = bootstrapAdmin ? repository.findByUid(user.uid()) : repository.findById(user.uid());
    if (existing.isPresent()) {
      var account = existing.get();
      if (account.getStatus() == AccountStatus.ACTIVE) {
        if (bootstrapAdmin && account.getRole() == AccountRole.CUSTOMER) {
          account.assignAccess(AccountRole.ADMIN, Set.of());
        }
        if (user.verifiedPhone() != null && !user.verifiedPhone().equals(account.getPhoneNumber())) {
          account.updateProfile(account.getDisplayName(), user.verifiedPhone());
        }
      }
      return account;
    }
    var account = new AccountEntity(user.uid(), user.email(), bootstrapAdmin ? AccountRole.ADMIN : AccountRole.CUSTOMER, AccountStatus.ACTIVE);
    if (user.verifiedPhone() != null) account.updateProfile("", user.verifiedPhone());
    return repository.save(account);
  }

  @Transactional(readOnly = true)
  public AccountEntity requireRole(AuthenticatedUser user, AccountRole role) {
    AccountEntity account = repository.findById(user.uid()).orElseThrow(() -> new SecurityException("Account not registered"));
    if (!account.getRole().permits(role) || account.getStatus() != AccountStatus.ACTIVE) throw new SecurityException("Access denied");
    return account;
  }

  @Transactional
  public AccountEntity updateProfile(AuthenticatedUser user, UpdateProfileRequest request) {
    AccountEntity account = repository.findByUid(user.uid()).orElseGet(() -> getOrCreate(user));
    if (account.getStatus() != AccountStatus.ACTIVE) throw new SecurityException("Access denied");
    String phone = user.verifiedPhone() == null ? account.getPhoneNumber() : user.verifiedPhone();
    account.updateProfile(request.displayName().trim(), phone);
    return repository.save(account);
  }

  @Transactional(readOnly = true)
  public AccountEntity requireActive(AuthenticatedUser user) {
    AccountEntity account = repository.findById(user.uid()).orElseThrow(() -> new SecurityException("Account not registered"));
    if (account.getStatus() != AccountStatus.ACTIVE) throw new SecurityException("Access denied");
    return account;
  }

  @Transactional(readOnly = true)
  public AccountEntity requireShoppingAccess(AuthenticatedUser user) {
    var account = requireActive(user);
    if (account.getRole() == AccountRole.DELIVERY || account.getRole() == AccountRole.RESTAURANT) {
      throw new SecurityException("This role cannot use customer ordering.");
    }
    return account;
  }

  @Transactional
  public void remove(AuthenticatedUser user) {
    AccountEntity account = repository.findByUid(user.uid()).orElseGet(() -> getOrCreate(user));
    account.remove();
  }

  @Transactional(readOnly = true)
  public java.util.Set<String> assignedRestaurantIds(AuthenticatedUser user) {
    return java.util.Set.copyOf(requireRole(user, AccountRole.RESTAURANT).getRestaurantIds());
  }

  @Transactional(readOnly = true)
  public void requireRestaurant(AuthenticatedUser user, String restaurantId) {
    AccountEntity account = requireRole(user, AccountRole.RESTAURANT);
    if (!account.getRole().isAdministrator() && !account.getRestaurantIds().contains(restaurantId))
      throw new SecurityException("This restaurant is not assigned to your account");
  }

  public AccountRepository repository() {
    return repository;
  }
}
