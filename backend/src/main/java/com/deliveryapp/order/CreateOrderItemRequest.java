package com.deliveryapp.order;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record CreateOrderItemRequest(
  @NotBlank String restaurantId,
  @NotBlank String menuItemId,
  @Min(1) @Max(100) int quantity,
  @jakarta.validation.constraints.Size(max=20) java.util.List<@NotNull @jakarta.validation.Valid ProductSelection> selections,
  @Min(1) Integer expectedPrice
) {
  public CreateOrderItemRequest(String restaurantId,String menuItemId,int quantity,java.util.List<ProductSelection> selections) {
    this(restaurantId,menuItemId,quantity,selections,null);
  }
  public CreateOrderItemRequest(String restaurantId,String menuItemId,int quantity) {
    this(restaurantId,menuItemId,quantity,null);
  }
}
