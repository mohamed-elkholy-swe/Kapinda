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
  String deliveryPersonPhone, String notes, String locationNotes, String discountCode
) {
  public OrderResponse(String id, OrderStatus status, String customerPhone, String customerAddress, String area,
      List<OrderItemResponse> items, int subtotal, int deliveryFee, int total, Instant createdAt,
      boolean restaurantCanUpdate, String customerName, boolean deliveryAssigned, String deliveryPersonName,
      String deliveryPersonPhone, String notes) {
    this(id, status, customerPhone, customerAddress, area, items, subtotal, deliveryFee, total, createdAt,
      restaurantCanUpdate, customerName, deliveryAssigned, deliveryPersonName, deliveryPersonPhone, notes, null, null);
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
