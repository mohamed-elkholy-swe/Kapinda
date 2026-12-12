package com.deliveryapp.restaurant;

import jakarta.validation.constraints.Min;

public record SaveMenuItemRequest(
  String name,
  String description,
  @jakarta.validation.constraints.NotNull @Min(1) Integer price,
  @jakarta.validation.constraints.Size(max = 2000) @org.hibernate.validator.constraints.URL(protocol = "https") String photoUrl,
  @jakarta.validation.constraints.Size(max = 100) String category, java.util.List<ProductOption> options, Boolean offerEnabled, @Min(1) Integer offerPrice, java.time.LocalDate offerStart, java.time.LocalDate offerEnd,
  @jakarta.validation.constraints.Size(max = 255) String nameAr,
  @jakarta.validation.constraints.Size(max = 255) String nameEn,
  @Min(1) @jakarta.validation.constraints.Max(99) Integer offerPercent,
  @jakarta.validation.constraints.Size(max = 1000) String descriptionAr,
  @jakarta.validation.constraints.Size(max = 1000) String descriptionEn
) {
  public SaveMenuItemRequest(String name, String description, int price, String photoUrl, String category,
      java.util.List<ProductOption> options, Boolean offerEnabled, Integer offerPrice,
      java.time.LocalDate offerStart, java.time.LocalDate offerEnd) {
    this(name, description, price, photoUrl, category, options, offerEnabled, offerPrice, offerStart, offerEnd, null, null, null, null, null);
  }

  public void validateDescriptionInput() {
    if (description != null && !description.isBlank() && descriptionAr == null && descriptionEn == null)
      throw new IllegalArgumentException("اكتب الوصف بالعربي والإنجليزي / Enter the description in both languages.");
  }

  public void validateEditorFields() {
    validateDescriptionInput();
    if (nameAr == null || !nameAr.matches("(?s).*\\p{IsArabic}.*"))
      throw new IllegalArgumentException("أدخل اسم الصنف بالعربي / Enter the item name in Arabic.");
    if (nameEn == null || !nameEn.matches("(?s).*[A-Za-z].*"))
      throw new IllegalArgumentException("أدخل اسم الصنف بالإنجليزي / Enter the item name in English.");
    if (Boolean.TRUE.equals(offerEnabled) && offerPercent == null)
      throw new IllegalArgumentException("أدخل نسبة الخصم / Enter the discount percentage.");
  }

  @jakarta.validation.constraints.AssertTrue
  public boolean isNamed() {
    return (name != null && !name.isBlank()) || (nameAr != null && !nameAr.isBlank() && nameEn != null && !nameEn.isBlank());
  }

  public SaveMenuItemRequest(String name,String description,int price,String photoUrl,String category,java.util.List<ProductOption> options) {
    this(name,description,price,photoUrl,category,options,null,null,null,null);
  }
  public SaveMenuItemRequest(String name,String description,int price,String photoUrl,String category) {
    this(name,description,price,photoUrl,category,null);
  }

  public SaveMenuItemRequest(String name, String description, int price, String photoUrl) {
    this(name, description, price, photoUrl, null);
  }
  public SaveMenuItemRequest(String name, String description, int price) {
    this(name, description, price, null, null);
  }
}
