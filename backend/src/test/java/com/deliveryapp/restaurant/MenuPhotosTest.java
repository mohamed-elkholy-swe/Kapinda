package com.deliveryapp.restaurant;

import org.junit.jupiter.api.Test;
import java.util.List;
import java.util.Optional;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class MenuPhotosTest {
  @Test void updatingRestaurantDetailsPreservesPublishedMenuPhotos() {
    var repository = mock(RestaurantRepository.class);
    var entity = new RestaurantEntity("r", "Kitchen", "food", "New", "30 min", 0, "restaurant");
    var details = new RestaurantDetails();
    details.menuImages = List.of("https://example.com/menu-2.jpg", "https://example.com/menu-1.jpg");
    entity.setDetails(details);
    when(repository.findById("r")).thenReturn(Optional.of(entity));
    var categories = mock(RestaurantCategoryService.class);
    when(categories.requireId("food")).thenReturn("food");
    var service = new RestaurantService(repository, mock(MenuItemRepository.class), categories);

    var restaurant = service.update("r", RestaurantRequests.valid("food"));

    assertEquals(details.menuImages, restaurant.details().menuImages);
    assertEquals("المطبخ", restaurant.details().nameAr);
    assertEquals("Kitchen", restaurant.details().nameEn);
    assertEquals("food", restaurant.art());
  }
}
