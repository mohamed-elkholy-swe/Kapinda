package com.deliveryapp.restaurant;

public record MenuItem(
  String id,
  String name,
  String description,
  int price,
  String photoUrl,
  String category,
  boolean active, java.util.List<ProductOption> options, Integer offerPrice, java.time.LocalDate offerStart, java.time.LocalDate offerEnd, String nameAr, String nameEn, Integer offerPercent, String descriptionAr, String descriptionEn
) {
  public MenuItem(String id, String name, String description, int price, String photoUrl, String category,
      boolean active, java.util.List<ProductOption> options, Integer offerPrice, java.time.LocalDate offerStart, java.time.LocalDate offerEnd) {
    this(id, name, description, price, photoUrl, category, active, options, offerPrice, offerStart, offerEnd, null, null, null, null, null);
  }

  public MenuItem(String id, String name, String description, int price, String photoUrl, String category, boolean active, java.util.List<ProductOption> options) {
    this(id,name,description,price,photoUrl,category,active,options,null,null,null);
  }
  public MenuItem(String id, String name, String description, int price, String photoUrl, String category, boolean active) {
    this(id,name,description,price,photoUrl,category,active,java.util.List.of());
  }

  public MenuItem(String id, String name, String description, int price, String photoUrl, String category) {
    this(id, name, description, price, photoUrl, category, true);
  }
  public MenuItem(String id, String name, String description, int price, String photoUrl) {
    this(id, name, description, price, photoUrl, null);
  }
  public MenuItem(String id, String name, String description, int price) {
    this(id, name, description, price, null, null);
  }
}
