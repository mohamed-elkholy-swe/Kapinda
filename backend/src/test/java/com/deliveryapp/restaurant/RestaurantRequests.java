package com.deliveryapp.restaurant;

final class RestaurantRequests {
  private RestaurantRequests() {}

  static SaveRestaurantRequest valid(String category) {
    return valid(category, "https://example.com/kitchen.jpg", null);
  }

  static SaveRestaurantRequest valid(String category, String photoUrl, Integer priority) {
    return new SaveRestaurantRequest("المطبخ", "Kitchen", category, "30 min", 0,
      null, null, priority, photoUrl, "18:00", "02:00", "شارع رئيسي", "Main street",
      30.19, 31.13, null);
  }
}
