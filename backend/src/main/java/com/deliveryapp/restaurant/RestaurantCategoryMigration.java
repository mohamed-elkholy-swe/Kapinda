package com.deliveryapp.restaurant;

import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Order(20)
public class RestaurantCategoryMigration implements CommandLineRunner {
  private static final java.util.regex.Pattern ARABIC = java.util.regex.Pattern.compile("\\p{IsArabic}");
  private static final java.util.regex.Pattern ENGLISH = java.util.regex.Pattern.compile("[A-Za-z]");
  private final RestaurantRepository restaurants;
  private final RestaurantCategoryService categories;
  public RestaurantCategoryMigration(RestaurantRepository restaurants, RestaurantCategoryService categories) {
    this.restaurants = restaurants;
    this.categories = categories;
  }
  @Override @Transactional
  public void run(String... args) {
    for (var restaurant : restaurants.findAll()) {
      restaurant.setCategory(categories.importExisting(restaurant.getCategory()));
      backfillName(restaurant);
    }
  }

  private void backfillName(RestaurantEntity restaurant) {
    String name = restaurant.getName().trim();
    boolean arabic = ARABIC.matcher(name).find();
    if (!arabic && !ENGLISH.matcher(name).find()) return;

    var details = restaurant.getDetails();
    if (details == null) details = new RestaurantDetails();
    if (arabic && (details.nameAr == null || details.nameAr.isBlank())) {
      details.nameAr = name;
    } else if (!arabic && (details.nameEn == null || details.nameEn.isBlank())) {
      details.nameEn = name;
    }
    restaurant.setDetails(details);
  }
}
