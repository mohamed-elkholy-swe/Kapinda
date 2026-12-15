package com.deliveryapp.order;

import java.time.Instant;
import java.util.List;

public record OrderResponse(
  String id,
  OrderStatus status,
  String customerPhone,
  String customerAddress,
  String area,
  List<OrderItemResponse> items,
  int subtotal,
  int deliveryFee,
  int total,
  Instant createdAt,
  boolean restaurantCanUpdate,
  String customerName,
  boolean deliveryAssigned,
  String deliveryPersonName,
  String deliveryPersonPhone, String notes, String locationNotes, String discountCode, String cancellationReason,
  int serviceFee, int deliveryDiscount, Instant deliveredAt
) {
  public OrderResponse(String id, OrderStatus status, String customerPhone, String customerAddress, String area,
      List<OrderItemResponse> items, int subtotal, int deliveryFee, int total, Instant createdAt,
      boolean restaurantCanUpdate, String customerName, boolean deliveryAssigned,
      String deliveryPersonName, String deliveryPersonPhone, String notes, String locationNotes,
      String discountCode, String cancellationReason) {
    this(id, status, customerPhone, customerAddress, area, items, subtotal, deliveryFee, total, createdAt,
      restaurantCanUpdate, customerName, deliveryAssigned, deliveryPersonName, deliveryPersonPhone, notes,
      locationNotes, discountCode, cancellationReason, 0, 0, null);
  }

  public OrderResponse(String id, OrderStatus status, String customerPhone, String customerAddress, String area,
      List<OrderItemResponse> items, int subtotal, int deliveryFee, int total, Instant createdAt,
      boolean restaurantCanUpdate, String customerName, boolean deliveryAssigned, String deliveryPersonName,
      String deliveryPersonPhone, String notes) {
    this(id, status, customerPhone, customerAddress, area, items, subtotal, deliveryFee, total, createdAt,
      restaurantCanUpdate, customerName, deliveryAssigned, deliveryPersonName, deliveryPersonPhone, notes, null, null, null);
  }

  public OrderResponse(String id,OrderStatus status,String customerPhone,String customerAddress,String area,List<OrderItemResponse> items,int subtotal,int deliveryFee,int total,Instant createdAt,boolean restaurantCanUpdate,String customerName,boolean deliveryAssigned,String deliveryPersonName,String deliveryPersonPhone) {
    this(id,status,customerPhone,customerAddress,area,items,subtotal,deliveryFee,total,createdAt,restaurantCanUpdate,customerName,deliveryAssigned,deliveryPersonName,deliveryPersonPhone,null);
  }

  public OrderResponse(String id,OrderStatus status,String customerPhone,String customerAddress,String area,List<OrderItemResponse> items,int subtotal,int deliveryFee,int total,Instant createdAt,boolean restaurantCanUpdate,String customerName) {
    this(id,status,customerPhone,customerAddress,area,items,subtotal,deliveryFee,total,createdAt,restaurantCanUpdate,customerName,false,"","");
  }
  public OrderResponse(String id,OrderStatus status,String customerPhone,String customerAddress,String area,List<OrderItemResponse> items,int subtotal,int deliveryFee,int total,Instant createdAt) {
    this(id,status,customerPhone,customerAddress,area,items,subtotal,deliveryFee,total,createdAt,false, "");
  }
  public OrderResponse(String id,OrderStatus status,String customerPhone,String customerAddress,String area,List<OrderItemResponse> items,int subtotal,int deliveryFee,int total,Instant createdAt,boolean restaurantCanUpdate) {
    this(id,status,customerPhone,customerAddress,area,items,subtotal,deliveryFee,total,createdAt,restaurantCanUpdate, "");
  }
}
