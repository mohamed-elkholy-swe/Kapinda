package com.deliveryapp.order;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.List;

public record CreateOrderRequest(
  @NotBlank(message = "اسم العميل مطلوب / Customer name is required") @Size(max = 100, message = "الاسم يجب ألا يتجاوز ١٠٠ حرف / Name must not exceed 100 characters") String customerName,
  @NotBlank @Size(min = 10) String customerPhone,
  @Size(max = 255) String customerAddress,
  String area,
  @NotEmpty List<@Valid CreateOrderItemRequest> items, @Size(max=1000) String notes,
  DeliveryRouting.Pin destination, Integer expectedDeliveryFee, @Size(max = 32) String discountCode, Integer expectedDiscount, @Size(max = 500) String locationNotes
) {
  public CreateOrderRequest(String customerName, String customerPhone, String customerAddress, String area,
      List<CreateOrderItemRequest> items, String notes, DeliveryRouting.Pin destination, Integer expectedDeliveryFee,
      String discountCode, Integer expectedDiscount) {
    this(customerName, customerPhone, customerAddress, area, items, notes, destination, expectedDeliveryFee,
      discountCode, expectedDiscount, null);
  }

  public CreateOrderRequest(String customerName, String customerPhone, String customerAddress, String area,
      List<CreateOrderItemRequest> items, String notes, DeliveryRouting.Pin destination, Integer expectedDeliveryFee) {
    this(customerName, customerPhone, customerAddress, area, items, notes, destination, expectedDeliveryFee, null, null);
  }
  public CreateOrderRequest(String customerName,String customerPhone,String customerAddress,String area,List<CreateOrderItemRequest> items) {
    this(customerName,customerPhone,customerAddress,area,items,null,null,null);
  }

  public CreateOrderRequest(String customerName, String customerPhone, String customerAddress, String area,
      List<CreateOrderItemRequest> items, String notes) {
    this(customerName, customerPhone, customerAddress, area, items, notes, null, null);
  }
}
