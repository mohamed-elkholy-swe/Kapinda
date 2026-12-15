package com.deliveryapp.restaurant;

import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class MenuCategoriesTest {
  @Test void bulkImportRejectsUnsavedCategoriesBeforeAddingAnyItems() {
    var entities = mock(RestaurantRepository.class);
    var entity = restaurant("r");
    when(entities.findForUpdate("r")).thenReturn(Optional.of(entity));
    var service = new RestaurantService(entities, mock(MenuItemRepository.class), mock(RestaurantCategoryService.class));
    MenuCategoryCatalog.add(entity, "مشروبات", "Drinks");
    var tea = new BulkMenuItemRequest.Item("شاي", "Tea", 20, "drinks", "https://example.com/tea.jpg");
    var fries = new BulkMenuItemRequest.Item("بطاطس", "Fries", 30, "Sides", "https://example.com/fries.jpg");

    assertThrows(ResponseStatusException.class, () -> service.addMenuItems("r", List.of(tea, fries)));
    assertTrue(entity.getMenu().isEmpty());
    assertEquals(1, MenuCategoryCatalog.list(entity).size());

    var item = service.addMenuItems("r", List.of(tea)).get(0);
    assertEquals("مشروبات", item.category());
    assertEquals("شاي", item.nameAr());
    assertEquals("Tea", item.nameEn());
    assertEquals(20, item.price());
    assertEquals("https://example.com/tea.jpg", item.photoUrl());
    assertEquals("", item.description());

    var coffee = new BulkMenuItemRequest.Item("قهوة", "Coffee", 25, "drinks", null);
    assertNull(service.addMenuItems("r", List.of(coffee)).get(0).photoUrl());
  }

  @Test void bulkRowsRequireNamesPriceAndCategoryAndValidateOptionalPhotoUrl() {
    try (var factory = jakarta.validation.Validation.buildDefaultValidatorFactory()) {
      var validator = factory.getValidator();
      var invalid = new BulkMenuItemRequest(List.of(new BulkMenuItemRequest.Item("", "", null, "", "")));
      var fields = validator.validate(invalid).stream()
        .map(violation -> violation.getPropertyPath().toString()).toList();
      for (var field : List.of("nameAr", "nameEn", "price", "category")) {
        assertTrue(fields.contains("items[0]." + field), field);
      }
      assertFalse(fields.contains("items[0].photoUrl"));
      var withoutPhoto = new BulkMenuItemRequest.Item("شاي", "Tea", 20, "Drinks", null);
      assertTrue(validator.validate(withoutPhoto).isEmpty());
      var insecure = new BulkMenuItemRequest.Item("شاي", "Tea", 20, "Drinks", "http://example.com/tea.jpg");
      assertFalse(validator.validate(insecure).isEmpty());
    }
  }
  private RestaurantEntity restaurant(String id) {
    return new RestaurantEntity(id, "Kitchen", "food", "New", "30", 0, "restaurant");
  }

  @Test void savesBilingualCategoriesAndArabicOnlyCategoriesWithoutDuplicates() {
    var entity = restaurant("r");
    MenuCategoryCatalog.add(entity, " مشروبات ", " Drinks ");
    MenuCategoryCatalog.add(entity, "مَشروبات", "drinks");
    MenuCategoryCatalog.add(entity, "حلويات", null);
    var categories = MenuCategoryCatalog.list(entity);
    assertEquals(2, categories.size());
    assertEquals("مشروبات", categories.get(0).nameAr());
    assertEquals("Drinks", categories.get(0).nameEn());
    assertNull(categories.get(1).nameEn());
    assertEquals("مشروبات", MenuCategoryCatalog.requireCategory(entity, "مشروبات"));
    assertThrows(ResponseStatusException.class, () -> MenuCategoryCatalog.requireCategory(entity, "Unknown"));
    assertThrows(ResponseStatusException.class, () -> MenuCategoryCatalog.requireCategory(restaurant("other"), "مشروبات"));
  }
  @Test void legacyNamesCanGainTranslationsWithoutBreakingExistingItems() {
    var entity = restaurant("r");
    var item = new MenuItemEntity("dish", "Tea", "", 20);
    item.setCategory("Drinks");
    entity.addMenuItem(item);
    MenuCategoryCatalog.add(entity, "مشروبات", "Drinks");
    var category = MenuCategoryCatalog.list(entity).get(0);
    assertEquals("Drinks", category.id());
    assertEquals("مشروبات", category.nameAr());
    assertEquals("Drinks", item.getCategory());
    assertEquals(1, MenuCategoryCatalog.list(entity).size());
    var converter = new MenuCategoryDefinitionsConverter();
    assertEquals(List.of(category), converter.convertToEntityAttribute(converter.convertToDatabaseColumn(List.of(category))));
    assertTrue(converter.convertToEntityAttribute(null).isEmpty());
  }
  @Test void categoryDeletionKeepsDishesAndRejectsUnknownCategoriesOnItemUpdates() {
    var entities = mock(RestaurantRepository.class);
    var items = mock(MenuItemRepository.class);
    var entity = restaurant("r");
    when(entities.findById("r")).thenReturn(Optional.of(entity));
    var service = new RestaurantService(entities, items, mock(RestaurantCategoryService.class));
    service.addMenuCategory("r", "مشروبات", "Drinks");
    var item = service.addMenuItem("r", new SaveMenuItemRequest("Tea", "", 20, null, "مشروبات"));
    var stored = entity.getMenu().get(0);
    when(items.findById(item.id())).thenReturn(Optional.of(stored));
    assertThrows(ResponseStatusException.class, () -> service.updateMenuItem("r", item.id(), new SaveMenuItemRequest("Tea", "", 20, null, "Unsaved")));
    service.deleteMenuCategory("r", "مشروبات");
    assertEquals(1, entity.getMenu().size());
    assertNull(stored.getCategory());
    assertTrue(entity.getDetails().menuCategoryDefinitions.isEmpty());
    assertTrue(MenuCategoryCatalog.list(entity).isEmpty());
  }
  @Test void validatesRequiredArabicAndOptionalEnglish() {
    try (var factory = jakarta.validation.Validation.buildDefaultValidatorFactory()) {
      var validator = factory.getValidator();
      assertFalse(validator.validate(new SaveMenuCategoryRequest("", "Drinks")).isEmpty());
      assertTrue(validator.validate(new SaveMenuCategoryRequest("مشروبات", null)).isEmpty());
      assertFalse(validator.validate(new SaveMenuCategoryRequest("مشروبات", "x".repeat(101))).isEmpty());
    }
  }
}
