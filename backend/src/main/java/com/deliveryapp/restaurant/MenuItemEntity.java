package com.deliveryapp.restaurant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@org.hibernate.annotations.DynamicUpdate
@Table(name = "menu_items")
public class MenuItemEntity {
  @jakarta.persistence.Convert(converter = ProductOptionsConverter.class)
  @Column(name = "product_options", columnDefinition = "text")
  private java.util.List<ProductOption> options = java.util.List.of();
  public java.util.List<ProductOption> getOptions() {
    return options == null ? java.util.List.of() : options;
  }
  public void setOptions(java.util.List<ProductOption> value) {
    options = ProductOption.validate(value);
  }
  // Existing database rows remain active when this column is added.
  private Boolean active = true;
  public boolean isActive() {
    return !Boolean.FALSE.equals(active);
  }
  public void setActive(boolean active) {
    this.active = active;
  }

  @Id
  private String id;

  @Column(nullable = false)
  private String name;

  @Column(name = "name_ar") private String nameAr;
  @Column(name = "name_en") private String nameEn;

  @Column(nullable = false)
  private String description;
  @Column(length = 1000) private String descriptionAr;
  @Column(length = 1000) private String descriptionEn;

  public String getDescriptionAr() { return descriptionAr; }
  public String getDescriptionEn() { return descriptionEn; }

  public void setDescriptions(String ar, String en) {
    descriptionAr = ar;
    descriptionEn = en;
    description = ar;
  }

  @Column(nullable = false)
  private int price;

  private Integer offerPrice;
  private Integer offerPercent;

  @Column(name = "offer_announcement_pending", nullable = false)
  private boolean offerAnnouncementPending;

  public void setOfferAnnouncementPending(boolean pending) {
    offerAnnouncementPending = pending;
  }

  public String getNameAr() { return nameAr; }
  public String getNameEn() { return nameEn; }
  public Integer getOfferPercent() { return offerPercent; }

  public void setBilingualName(String ar, String en) {
    nameAr = ar.trim();
    nameEn = en.trim();
  }

  public int configuredPrice(java.time.LocalDate date, int extra) {
    return configuredPrice(date, extra, null);
  }

  public int configuredPrice(java.time.LocalDate date, int extra, Integer sizePrice) {
    return configuredPrice(date, extra, sizePrice, 0);
  }

  public int configuredPrice(java.time.LocalDate date, int extra, Integer sizePrice, int campaignPercent) {
    int full = Math.addExact(sizePrice == null ? price : sizePrice, extra);
    int itemPrice = offerPercent != null && offerIsActive(date)
        ? percentPrice(full, offerPercent) : Math.max(1, full - (price - effectivePrice(date)));
    return isActive() && campaignPercent > 0 ? Math.min(itemPrice, percentPrice(full, campaignPercent)) : itemPrice;
  }

  private static int percentPrice(int full, int discount) {
    return (int) Math.max(1, (full * (100L - discount) + 50) / 100);
  }

  private boolean offerIsActive(java.time.LocalDate date) {
    return isActive() && (offerStart == null || !date.isBefore(offerStart))
      && (offerEnd == null || !date.isAfter(offerEnd));
  }

  public void setPercentageOffer(int percent, java.time.LocalDate start, java.time.LocalDate end) {
    if (percent < 1 || percent > 99) throw new IllegalArgumentException("Enter a discount from 1% to 99%");
    if (start == null || end == null || end.isBefore(start))
      throw new IllegalArgumentException("Offer dates are required and the end cannot precede the start");
    offerPrice = null;
    offerPercent = percent;
    offerStart = start;
    offerEnd = end;
  }

  private java.time.LocalDate offerStart;
  private java.time.LocalDate offerEnd;
  public Integer getOfferPrice() {
    return offerPrice;
  }
  public java.time.LocalDate getOfferStart() {
    return offerStart;
  }
  public java.time.LocalDate getOfferEnd() {
    return offerEnd;
  }
  public int effectivePrice(java.time.LocalDate date) {
    return isActive() && offerPrice != null && offerPrice > 0 && offerPrice < price && (offerStart == null || !date.isBefore(offerStart)) && (offerEnd == null || !date.isAfter(offerEnd)) ? offerPrice : price;
  }
  public void setOffer(Integer value, java.time.LocalDate start, java.time.LocalDate end) {
    if (value != null && (value <= 0 || value >= price)) throw new IllegalArgumentException("Offer price must be positive and below the original price");
    if (value != null && start != null && end != null && end.isBefore(start)) throw new IllegalArgumentException("Offer end date must not precede start date");
    offerPercent = null;
    offerPrice = value;
    offerStart = value == null ? null : start;
    offerEnd = value == null ? null : end;
  }
  @Column(length = 2000)
  private String photoUrl;
  public String getPhotoUrl() {
    return photoUrl;
  }
  public void setPhotoUrl(String value) {
    photoUrl = value;
  }

  @Column(length = 100)
  private String category;
  public String getCategory() {
    return category;
  }
  public void setCategory(String value) {
    category = value;
  }

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "restaurant_id", nullable = false)
  private RestaurantEntity restaurant;

  protected MenuItemEntity() {}

  public MenuItemEntity(String id, String name, String description, int price) {
    this.id = id;
    this.name = name;
    this.description = description;
    this.price = price;
  }

  public String getId() {
    return id;
  }

  public String getName() {
    return name;
  }

  public String getDescription() {
    return description;
  }

  public int getPrice() {
    return price;
  }

  public RestaurantEntity getRestaurant() {
    return restaurant;
  }

  public void setRestaurant(RestaurantEntity restaurant) {
    this.restaurant = restaurant;
  }

  public void update(String name, String description, int price) {
    this.name = name;
    this.description = description;
    this.price = price;
  }
}
