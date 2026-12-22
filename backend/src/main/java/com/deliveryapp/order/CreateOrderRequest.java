package com.deliveryapp.order;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.util.List;

public record CreateOrderRequest(
  @NotBlank(message = "اسم العميل مطلوب / Customer name is required") @Size(max = 100, message = "الاسم يجب ألا يتجاوز ١٠٠ حرف / Name must not exceed 100 characters") String customerName,
  @NotBlank(message = "أدخل رقم الهاتف. / Enter your phone number.")
  @Pattern(regexp = "(?=(?:[^0-9]*[0-9]){10})[+0-9 ()-]{10,20}", message = "أدخل رقم هاتف صحيح. / Enter a valid phone number.") String customerPhone,
  @NotBlank(message = CreateOrderRequest.ADDRESS_REQUIRED)
  @Size(max = 255, message = CreateOrderRequest.ADDRESS_TOO_LONG) String customerAddress,
  String area,
  @NotEmpty List<@NotNull @Valid CreateOrderItemRequest> items, @Size(max=1000) String notes,
  @NotNull(message = "حدد موقع التوصيل على الخريطة. / Choose your delivery location on the map.") @Valid DeliveryRouting.Pin destination,
  @NotNull @PositiveOrZero Integer expectedDeliveryFee, @Size(max = 32) String discountCode,
  Integer expectedDiscount, @Size(max = 500) String locationNotes, @PositiveOrZero Integer expectedServiceFee
) {
  CreateOrderRequest withCustomerPhone(String verifiedPhone) {
    return new CreateOrderRequest(customerName, verifiedPhone, customerAddress, area, items, notes, destination,
      expectedDeliveryFee, discountCode, expectedDiscount, locationNotes, expectedServiceFee);
  }

  public CreateOrderRequest(String customerName, String customerPhone, String customerAddress, String area,
      List<CreateOrderItemRequest> items, String notes, DeliveryRouting.Pin destination, Integer expectedDeliveryFee,
      String discountCode, Integer expectedDiscount, String locationNotes) {
    this(customerName, customerPhone, customerAddress, area, items, notes, destination, expectedDeliveryFee,
      discountCode, expectedDiscount, locationNotes, null);
  }

  static final String ADDRESS_REQUIRED = "أدخل العنوان بالتفصيل. / Enter your detailed address.";
  static final String ADDRESS_TOO_LONG = "العنوان يجب ألا يزيد عن ٢٥٥ حرفًا. / Enter an address of at most 255 characters.";

  public CreateOrderRequest(String customerName, String customerPhone, String customerAddress, String area,
      List<CreateOrderItemRequest> items, String notes, DeliveryRouting.Pin destination, Integer expectedDeliveryFee,
      String discountCode, Integer expectedDiscount) {
    this(customerName, customerPhone, customerAddress, area, items, notes, destination, expectedDeliveryFee,
      discountCode, expectedDiscount, null, null);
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
