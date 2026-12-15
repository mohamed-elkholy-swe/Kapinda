package com.deliveryapp.restaurant;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.hibernate.validator.constraints.URL;

public record SaveRestaurantRequest(
  @NotBlank @Size(max = 255) @Pattern(regexp = ".*\\p{IsArabic}.*") String nameAr,
  @NotBlank @Size(max = 255) @Pattern(regexp = ".*[A-Za-z].*") String nameEn,
  @NotBlank String category,
  @NotBlank String deliveryTime,
  @NotNull @Min(0) Integer minimumOrder,
  @Size(max = 1000) String description,
  @Pattern(regexp = "food|groceries|pharmacy") String storeType,
  @Min(1) @Max(5) Integer priority,
  @NotBlank @Size(max = 2000) @URL(protocol = "https") String photoUrl,
  @NotBlank @Pattern(regexp = "([01][0-9]|2[0-3]):[0-5][0-9]") String openingTime,
  @NotBlank @Pattern(regexp = "([01][0-9]|2[0-3]):[0-5][0-9]") String closingTime,
  @NotBlank @Size(max = 1000) @Pattern(regexp = "(?s).*\\p{IsArabic}.*") String addressAr,
  @NotBlank @Size(max = 1000) @Pattern(regexp = "(?s).*[A-Za-z].*") String addressEn,
  @NotNull @DecimalMin("-85") @DecimalMax("85") Double latitude,
  @NotNull @DecimalMin("-180") @DecimalMax("180") Double longitude,
  @Size(max = 2000) String mapsUrl,
  @Size(max = 1000) String descriptionAr,
  @Size(max = 1000) String descriptionEn,
  @Size(max = 50) java.util.List<@NotBlank String> additionalCategories
) {
  public SaveRestaurantRequest(String nameAr, String nameEn, String category, String deliveryTime,
      Integer minimumOrder, String description, String storeType, Integer priority, String photoUrl,
      String openingTime, String closingTime, String addressAr, String addressEn, Double latitude,
      Double longitude, String mapsUrl, String descriptionAr, String descriptionEn) {
    this(nameAr, nameEn, category, deliveryTime, minimumOrder, description, storeType, priority, photoUrl,
      openingTime, closingTime, addressAr, addressEn, latitude, longitude, mapsUrl, descriptionAr, descriptionEn, null);
  }

  public SaveRestaurantRequest(String nameAr, String nameEn, String category, String deliveryTime,
      Integer minimumOrder, String description, String storeType, Integer priority, String photoUrl,
      String openingTime, String closingTime, String addressAr, String addressEn, Double latitude,
      Double longitude, String mapsUrl) {
    this(nameAr, nameEn, category, deliveryTime, minimumOrder, description, storeType, priority, photoUrl,
      openingTime, closingTime, addressAr, addressEn, latitude, longitude, mapsUrl, null, null);
  }
}
