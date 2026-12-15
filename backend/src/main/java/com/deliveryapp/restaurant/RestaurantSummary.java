package com.deliveryapp.restaurant;

/** Scalar projection: listing queries never hydrate restaurant entities or menus. */
public record RestaurantSummary(String id, String name, String category, String rating,
    String deliveryTime, int minimumOrder, String art, Long ratingCount,
    String photoUrl, Boolean orderingTermsVerified, String description, Boolean active, String storeType, Integer priority, String openingTime, String closingTime,
    String nameAr, String nameEn, String descriptionAr, String descriptionEn, String[] additionalCategories) {
  public RestaurantSummary(String id, String name, String category, String rating, String deliveryTime, int minimumOrder,
      String art, Long ratingCount, String photoUrl, Boolean orderingTermsVerified, String description, Boolean active,
      String storeType, Integer priority, String openingTime, String closingTime) {
    this(id, name, category, rating, deliveryTime, minimumOrder, art, ratingCount, photoUrl, orderingTermsVerified,
      description, active, storeType, priority, openingTime, closingTime, null, null, null, null, new String[0]);
  }
  public RestaurantSummary(String id,String name,String category,String rating,String deliveryTime,int minimumOrder,String art,Long ratingCount,String photoUrl,Boolean orderingTermsVerified,String description,Boolean active,String storeType,Integer priority) {
    this(id,name,category,rating,deliveryTime,minimumOrder,art,ratingCount,photoUrl,orderingTermsVerified,description,active,storeType,priority,null,null);
  }
  public RestaurantSummary(String id,String name,String category,String rating,String deliveryTime,int minimumOrder,String art,Long ratingCount,String photoUrl,Boolean orderingTermsVerified,String description,Boolean active,String storeType) {
    this(id,name,category,rating,deliveryTime,minimumOrder,art,ratingCount,photoUrl,orderingTermsVerified,description,active,storeType,null);
  }
  public RestaurantSummary(String id,String name,String category,String rating,String deliveryTime,int minimumOrder,String art,Long ratingCount,String photoUrl,Boolean orderingTermsVerified) {
    this(id,name,category,rating,deliveryTime,minimumOrder,art,ratingCount,photoUrl,orderingTermsVerified,null,true,"food");
  }
  public RestaurantSummary {
    active = !Boolean.FALSE.equals(active);
    storeType = storeType == null ? "food" : storeType;
    priority = priority == null ? 3 : priority;
    ratingCount = ratingCount == null ? 0L : ratingCount;
    if (ratingCount == 0) rating = "New";
  }
}
