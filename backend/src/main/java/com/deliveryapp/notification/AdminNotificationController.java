package com.deliveryapp.notification;

import com.deliveryapp.account.*;
import com.deliveryapp.config.HomeSettingsService;
import com.deliveryapp.config.HomeSettingsController;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.web.bind.annotation.*;

@RestController
public class AdminNotificationController {
  private final AccountService accounts;
  private final NotificationService notifications;
  private final HomeSettingsService home;
  public AdminNotificationController(AccountService accounts,NotificationService notifications,HomeSettingsService home) {
    this.accounts=accounts;
    this.notifications=notifications;
    this.home=home;
  }
  public record Broadcast(@Pattern(regexp="OFFER|GENERAL|ALERT") @NotNull String kind,
    @NotBlank @Size(max=120) String titleAr, @NotBlank @Size(max=120) String titleEn,
    @NotBlank @Size(max=500) String messageAr, @NotBlank @Size(max=500) String messageEn, @Size(max=100) String restaurantId) {
    public Broadcast(String kind,String titleAr,String titleEn,String messageAr,String messageEn) {
      this(kind,titleAr,titleEn,messageAr,messageEn,null);
    }
  }
  public record Result(int recipients, HomeSettingsController.Settings homeSettings) {}
  @PostMapping("/api/admin/notifications")
  @org.springframework.transaction.annotation.Transactional(rollbackFor=Exception.class)
  public Result send(@RequestAttribute AuthenticatedUser authenticatedUser,@Valid @RequestBody Broadcast request) throws com.fasterxml.jackson.core.JsonProcessingException {
    accounts.requireRole(authenticatedUser,AccountRole.ADMIN);
    return publish(request);
  }

  @PostMapping("/api/restaurant-workspace/restaurants/{restaurantId}/offer-notifications")
  @org.springframework.transaction.annotation.Transactional(rollbackFor=Exception.class)
  public Result sendRestaurantOffer(@RequestAttribute("authenticatedUser") AuthenticatedUser user, @PathVariable String restaurantId,
                                    @Valid @RequestBody Broadcast request) throws com.fasterxml.jackson.core.JsonProcessingException {
    accounts.requireRestaurant(user, restaurantId);
    if (!"OFFER".equals(request.kind())) throw new IllegalArgumentException("Expected an offer");
    return publish(new Broadcast("OFFER", request.titleAr(), request.titleEn(),
        request.messageAr(), request.messageEn(), restaurantId));
  }

  private Result publish(Broadcast request) throws com.fasterxml.jackson.core.JsonProcessingException {
    String titleAr=request.titleAr().strip(), titleEn=request.titleEn().strip(), messageAr=request.messageAr().strip(), messageEn=request.messageEn().strip();
    var settings = "GENERAL".equals(request.kind()) ? null : home.publish(request.kind(),titleAr,titleEn,messageAr,messageEn,request.restaurantId());
    String kind = "ALERT".equals(request.kind()) ? "ANNOUNCEMENT" : request.kind();
    int recipients = "OFFER".equals(kind) && request.restaurantId() != null && !request.restaurantId().isBlank()
        ? notifications.broadcast(kind, titleAr, titleEn, messageAr, messageEn, request.restaurantId().strip())
        : notifications.broadcast(kind, titleAr, titleEn, messageAr, messageEn);
    return new Result(recipients, settings);
  }
}
