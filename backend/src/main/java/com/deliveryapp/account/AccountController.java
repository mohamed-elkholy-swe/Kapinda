package com.deliveryapp.account;

import org.springframework.web.bind.annotation.*;
import jakarta.validation.Valid;
import com.deliveryapp.notification.PushDeviceRepository;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;

@RestController
@RequestMapping("/api/account")
public class AccountController {
  private final AccountService service;
  private final PushDeviceRepository devices;
  public AccountController(AccountService service, PushDeviceRepository devices) {
    this.service = service;
    this.devices = devices;
  }

  @GetMapping("/me")
  public AccountResponse me(@RequestAttribute AuthenticatedUser authenticatedUser) {
    return AccountResponse.from(service.getOrCreate(authenticatedUser));
  }

  @PutMapping("/me")
  public AccountResponse update(@RequestAttribute AuthenticatedUser authenticatedUser, @Valid @RequestBody UpdateProfileRequest request) {
    return AccountResponse.from(service.updateProfile(authenticatedUser, request));
  }

  @DeleteMapping("/me")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  @Transactional
  public void remove(@RequestAttribute AuthenticatedUser authenticatedUser) {
    service.remove(authenticatedUser);
    devices.deleteAll(devices.findByUid(authenticatedUser.uid()));
  }
}
