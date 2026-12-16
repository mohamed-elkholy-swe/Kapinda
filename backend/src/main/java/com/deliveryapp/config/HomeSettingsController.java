package com.deliveryapp.config;

import com.deliveryapp.account.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.LocalDate;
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
                      @NotNull @Size(max=250) String descriptionAr, @NotNull @Size(max=250) String descriptionEn,
                      @Size(max=100) String restaurantId, @Size(max=36) String id, boolean hidden,
                      @Size(max=500) List<@NotBlank @Size(max=100) String> itemIds,
                      @Min(1) @Max(99) Integer discountPercent, LocalDate startDate, LocalDate endDate,
                      @Min(1) Integer maxOrders) {
    public Offer {
      restaurantId=restaurantId==null||restaurantId.isBlank()?null:restaurantId.strip();
      itemIds = itemIds == null ? List.of() : itemIds;
    }
    public Offer(String titleAr, String titleEn, String descriptionAr, String descriptionEn, String restaurantId,
                 String id, boolean hidden, List<String> itemIds, Integer discountPercent) {
      this(titleAr, titleEn, descriptionAr, descriptionEn, restaurantId, id, hidden, itemIds,
          discountPercent, null, null, null);
    }
    public Offer(String titleAr, String titleEn, String descriptionAr, String descriptionEn, String restaurantId,
                 String id, boolean hidden, List<String> itemIds) {
      this(titleAr, titleEn, descriptionAr, descriptionEn, restaurantId, id, hidden, itemIds, null);
    }
    public Offer(String titleAr, String titleEn, String descriptionAr, String descriptionEn, String restaurantId) {
      this(titleAr, titleEn, descriptionAr, descriptionEn, restaurantId, null, false, List.of());
    }
    public Offer(String titleAr,String titleEn,String descriptionAr,String descriptionEn) {
      this(titleAr,titleEn,descriptionAr,descriptionEn,null);
    }
  }
  public record Settings(@NotNull @Size(max=300) String announcementAr, @NotNull @Size(max=300) String announcementEn,
                         @NotNull @Size(max=100) List<@NotNull @Valid Offer> offers,
                         boolean groceriesComingSoon, boolean pharmacyComingSoon,
                         Boolean announcementVisible, boolean restaurantsComingSoon, Boolean ordersEnabled) {
    public Settings(String ar, String en, List<Offer> offers, boolean groceriesSoon, boolean pharmacySoon) {
      this(ar, en, offers, groceriesSoon, pharmacySoon, null, false, null);
    }

    public boolean showsAnnouncement() {
      return !Boolean.FALSE.equals(announcementVisible) && !announcementAr.isBlank() && !announcementEn.isBlank();
    }

    Settings withOffers(List<Offer> nextOffers) {
      return new Settings(announcementAr, announcementEn, nextOffers, groceriesComingSoon,
          pharmacyComingSoon, announcementVisible, restaurantsComingSoon, ordersEnabled);
    }
  }

  public record Display(@NotNull @Size(max=300) String announcementAr, @NotNull @Size(max=300) String announcementEn,
                        boolean announcementVisible, boolean restaurantsComingSoon,
                        boolean groceriesComingSoon, boolean pharmacyComingSoon, Boolean ordersEnabled) {
    public Display(String ar, String en, boolean visible, boolean restaurantsSoon, boolean groceriesSoon, boolean pharmacySoon) {
      this(ar, en, visible, restaurantsSoon, groceriesSoon, pharmacySoon, null);
    }
  }

  public record Offers(@NotNull @Size(max=100) List<@NotNull @Valid Offer> offers,
                       @NotNull @Size(max=100) List<@NotNull Offer> previousOffers,
                       @Size(max=36) String publishId) {}

  @GetMapping("/api/admin/home-offers")
  public List<Offer> adminOffers(@RequestAttribute("authenticatedUser") AuthenticatedUser user) throws com.fasterxml.jackson.core.JsonProcessingException {
    accounts.requireRole(user, AccountRole.ADMIN);
    return home.get().offers();
  }

  @GetMapping("/api/restaurant-workspace/restaurants/{restaurantId}/offers")
  public List<Offer> restaurantOffers(@RequestAttribute("authenticatedUser") AuthenticatedUser user, @PathVariable String restaurantId)
      throws com.fasterxml.jackson.core.JsonProcessingException {
    accounts.requireRestaurant(user, restaurantId);
    return home.offersFor(home.get(), restaurantId);
  }

  @PutMapping("/api/admin/home-display")
  @org.springframework.transaction.annotation.Transactional(rollbackFor = Exception.class)
  public Settings saveDisplay(@RequestAttribute("authenticatedUser") AuthenticatedUser user, @Valid @RequestBody Display display)
      throws com.fasterxml.jackson.core.JsonProcessingException {
    accounts.requireRole(user, AccountRole.ADMIN);
    var current = home.getForUpdate();
    return update(current, new Settings(display.announcementAr(), display.announcementEn(),
        current.offers(), display.groceriesComingSoon(), display.pharmacyComingSoon(),
        display.announcementVisible(), display.restaurantsComingSoon(), display.ordersEnabled()));
  }

  @PutMapping("/api/admin/home-offers")
  @org.springframework.transaction.annotation.Transactional(rollbackFor = Exception.class)
  public Settings saveOffers(@RequestAttribute("authenticatedUser") AuthenticatedUser user, @Valid @RequestBody Offers request)
      throws com.fasterxml.jackson.core.JsonProcessingException {
    accounts.requireRole(user, AccountRole.ADMIN);
    return replaceOffers(request, null);
  }

  @PutMapping("/api/restaurant-workspace/restaurants/{restaurantId}/offers")
  @org.springframework.transaction.annotation.Transactional(rollbackFor = Exception.class)
  public Settings saveRestaurantOffers(@RequestAttribute("authenticatedUser") AuthenticatedUser user, @PathVariable String restaurantId,
                                       @Valid @RequestBody Offers request)
      throws com.fasterxml.jackson.core.JsonProcessingException {
    accounts.requireRestaurant(user, restaurantId);
    return replaceOffers(request, restaurantId);
  }

  private Settings replaceOffers(Offers request, String restaurantId) throws com.fasterxml.jackson.core.JsonProcessingException {
    var next = home.replaceOffers(request.offers(), request.previousOffers(), restaurantId, request.publishId());
    if (request.publishId() != null) {
      var offer = next.offers().stream().filter(row -> request.publishId().equals(row.id())).findFirst().orElseThrow();
      notifications.broadcast("OFFER", offer.titleAr(), offer.titleEn(), offer.descriptionAr(), offer.descriptionEn(), offer.restaurantId());
    }
    return restaurantId == null ? next : next.withOffers(home.offersFor(next, restaurantId));
  }
  static final Settings DEFAULT = new Settings("", "", List.of(), true, true);

  @GetMapping("/api/home-settings")
  public Settings get() throws com.fasterxml.jackson.core.JsonProcessingException {
    return home.publicSettings();
  }

  @PutMapping("/api/admin/home-settings")
  @org.springframework.transaction.annotation.Transactional(rollbackFor = Exception.class)
  public Settings save(@RequestAttribute AuthenticatedUser authenticatedUser, @Valid @RequestBody Settings settings)
      throws com.fasterxml.jackson.core.JsonProcessingException {
    accounts.requireRole(authenticatedUser, AccountRole.ADMIN);
    return update(home.getForUpdate(), settings);
  }

  private Settings update(Settings previous, Settings settings) throws com.fasterxml.jackson.core.JsonProcessingException {
    boolean ar = settings.announcementAr().isBlank(), en = settings.announcementEn().isBlank();
    if (ar != en) throw new IllegalArgumentException("Provide both announcement languages or leave both empty");
    if (Boolean.TRUE.equals(settings.announcementVisible()) && ar)
      throw new IllegalArgumentException("Enter the alert in both languages before showing it");
    if (settings.ordersEnabled() == null && previous.ordersEnabled() != null) {
      settings = new Settings(settings.announcementAr(), settings.announcementEn(), settings.offers(),
          settings.groceriesComingSoon(), settings.pharmacyComingSoon(), settings.announcementVisible(),
          settings.restaurantsComingSoon(), previous.ordersEnabled());
    }
    home.save(settings);
    if (settings.showsAnnouncement() && (!previous.showsAnnouncement() || !previous.announcementAr().strip().equals(settings.announcementAr().strip()) || !previous.announcementEn().strip().equals(settings.announcementEn().strip()))) {
      notifications.broadcast("ANNOUNCEMENT","تنبيه كابيندا","Kapinda announcement",settings.announcementAr().strip(),settings.announcementEn().strip());
    }
    return settings;
  }
}
