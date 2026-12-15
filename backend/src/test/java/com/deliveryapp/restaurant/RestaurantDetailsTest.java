package com.deliveryapp.restaurant;

import org.junit.jupiter.api.Test;
import java.util.Optional;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class RestaurantDetailsTest {
  @Test void savesAddressAndOvernightHoursWithoutReplacingOtherDetails() {
    var repository = mock(RestaurantRepository.class);
    var entity = new RestaurantEntity("r", "Kitchen", "food", "New", "30 min", 0, "restaurant");
    var details = new RestaurantDetails();
    details.openingHours = "Daily";
    entity.setDetails(details);
    when(repository.findById("r")).thenReturn(Optional.of(entity));
    var categories = mock(RestaurantCategoryService.class);
    when(categories.requireId("food")).thenReturn("food");
    var service = new RestaurantService(repository, mock(MenuItemRepository.class), categories);
    var request = RestaurantRequests.valid("food");
    var result = service.update("r", request);
    assertEquals(request.nameAr(), result.details().nameAr);
    assertEquals(request.nameEn(), result.details().nameEn);
    assertEquals("food", result.art());
    assertEquals("شارع رئيسي", result.details().addressAr);
    assertEquals("Main street", result.details().addressEn);
    assertEquals(30.19, result.details().latitude);
    assertEquals(31.13, result.details().longitude);
    assertEquals("18:00", result.details().openingTime);
    assertEquals("02:00", result.details().closingTime);
    assertEquals("Daily", result.details().openingHours);
  }
}
