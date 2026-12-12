package com.deliveryapp.config;

import com.deliveryapp.account.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
public class HomeSettingsController {
  private final HomeSettingsService home;
  private final AccountService accounts;
  private final com.deliveryapp.notification.NotificationService notifications;

  public HomeSettingsController(HomeSettingsService home, AccountService accounts, com.deliveryapp.notification.NotificationService notifications) {
    this.home = home;
    this.accounts = accounts;
    this.notifications = notifications;
  }

  public record Offer(@NotBlank @Size(max=100) String titleAr, @NotBlank @Size(max=100) String titleEn,
                      @NotNull @Size(max=250) String descriptionAr, @NotNull @Size(max=250) String descriptionEn, @Size(max=100) String restaurantId) {
    public Offer {
      restaurantId=restaurantId==null||restaurantId.isBlank()?null:restaurantId.strip();
    }
    public Offer(String titleAr,String titleEn,String descriptionAr,String descriptionEn) {
      this(titleAr,titleEn,descriptionAr,descriptionEn,null);
    }
  }
  public record Settings(@NotNull @Size(max=300) String announcementAr, @NotNull @Size(max=300) String announcementEn,
                         @NotNull @Size(max=6) List<@NotNull @Valid Offer> offers,
                         boolean groceriesComingSoon, boolean pharmacyComingSoon) {}
  static final Settings DEFAULT = new Settings(
      "نستقبل الطلبات يومياً من ٤ مساءً حتى ٤ صباحاً بتوقيت القاهرة",
      "We accept orders daily from 4 PM to 4 AM Cairo time", List.of(), true, true);

  @GetMapping("/api/home-settings")
  public Settings get() throws com.fasterxml.jackson.core.JsonProcessingException {
    return home.get();
  }

  @PutMapping("/api/admin/home-settings")
  @org.springframework.transaction.annotation.Transactional(rollbackFor = Exception.class)
  public Settings save(@RequestAttribute AuthenticatedUser authenticatedUser, @Valid @RequestBody Settings settings)
      throws com.fasterxml.jackson.core.JsonProcessingException {
    accounts.requireRole(authenticatedUser, AccountRole.ADMIN);
    boolean ar = settings.announcementAr().isBlank(), en = settings.announcementEn().isBlank();
    if (ar != en) throw new IllegalArgumentException("Provide both announcement languages or leave both empty");
    var previous = get();
    home.save(settings);
    if (!ar && (!previous.announcementAr().strip().equals(settings.announcementAr().strip()) || !previous.announcementEn().strip().equals(settings.announcementEn().strip()))) {
      notifications.broadcast("ANNOUNCEMENT","تنبيه كابيندا","Kapinda announcement",settings.announcementAr().strip(),settings.announcementEn().strip());
    }
    return settings;
  }
}
