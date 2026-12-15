package com.deliveryapp.restaurant;

import com.deliveryapp.notification.NotificationService;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class ItemOffers {
  private static final ZoneId CAIRO = ZoneId.of("Africa/Cairo");
  private final MenuItemRepository items;
  private final NotificationService notifications;

  ItemOffers(MenuItemRepository items, NotificationService notifications) {
    this.items = items;
    this.notifications = notifications;
  }

  record Offer(String itemId, String restaurantId, String titleAr, String titleEn,
               String descriptionAr, String descriptionEn, String itemNameAr, String itemNameEn,
               Integer discountPercent, Integer discountAmount, int regularPrice, Integer discountedPrice, String photoUrl) {}

  @GetMapping("/api/restaurants/item-offers")
  @Transactional(readOnly = true)
  public List<Offer> activeOffers() {
    return items.activeOffers(LocalDate.now(CAIRO)).stream().map(ItemOffers::describe).toList();
  }

  @Scheduled(fixedDelay = 30000)
  @Transactional
  public void announceOffers() {
    for (var item : items.claimOfferAnnouncements(LocalDate.now(CAIRO))) {
      var offer = describe(item);
      notifications.broadcast("OFFER", offer.titleAr(), offer.titleEn(), offer.descriptionAr(), offer.descriptionEn(), offer.restaurantId());
      item.setOfferAnnouncementPending(false);
    }
  }

  private static Offer describe(MenuItemEntity item) {
    var restaurant = item.getRestaurant();
    var details = restaurant.getDetails();
    String restaurantAr = label(details == null ? null : details.nameAr, restaurant.getName());
    String restaurantEn = label(details == null ? null : details.nameEn, restaurant.getName());
    String itemAr = label(item.getNameAr(), item.getName());
    String itemEn = label(item.getNameEn(), item.getName());
    String discountAr = item.getOfferPercent() == null ? "الآن " + item.getOfferPrice() + " ج.م" : "خصم " + item.getOfferPercent() + "٪";
    String discountEn = item.getOfferPercent() == null ? "now EGP " + item.getOfferPrice() : item.getOfferPercent() + "% off";
    return new Offer(item.getId(), restaurant.getId(), "عرض على صنف", "Menu item deal",
      restaurantAr + ": " + itemAr + " · " + discountAr,
      restaurantEn + ": " + itemEn + " · " + discountEn, itemAr, itemEn,
      item.getOfferPercent(), item.getOfferPrice() == null ? null : item.getPrice() - item.getOfferPrice(), item.getPrice(),
      item.getOptions().stream().anyMatch(option -> "size".equals(option.type()))
        ? null : item.configuredPrice(LocalDate.now(CAIRO), 0),
      item.getPhotoUrl());
  }

  private static String label(String preferred, String fallback) {
    String name = preferred == null || preferred.isBlank() ? fallback : preferred;
    return name.length() <= 180 ? name : name.substring(0, 179) + "…";
  }
}
