package com.deliveryapp.restaurant;
import java.util.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
class ProductOptionsCatalogTest {
  @Test void editsAndRemovesAnItemDealWithoutChangingTheItem() {
    var menus = mock(MenuItemRepository.class);
    var store = new RestaurantEntity("r", "Kitchen", "burger", "New", "30 min", 0, "burger");
    var item = new MenuItemEntity("i", "Burger", "Includes a side", 100);
    store.addMenuItem(item);
    item.setOffer(80, null, null);
    when(menus.findById("i")).thenReturn(Optional.of(item));
    var service = new RestaurantService(mock(RestaurantRepository.class), menus, mock(RestaurantCategoryService.class));
    var day = java.time.LocalDate.of(2026, 12, 15);
    var updated = service.updateMenuOffer("r", "i", new RestaurantService.MenuOfferUpdate(25, null, day, day));
    assertEquals(25, updated.offerPercent());
    assertEquals(75, item.configuredPrice(day, 0));
    var cleared = service.updateMenuOffer("r", "i", new RestaurantService.MenuOfferUpdate(null, null, null, null));
    assertNull(cleared.offerPercent());
    assertNull(cleared.offerPrice());
    assertNull(cleared.offerStart());
    assertEquals(100, cleared.price());
    assertEquals("Includes a side", cleared.description());
    assertEquals(100, item.configuredPrice(day, 0));
    assertEquals(List.of(item), store.getMenu());
  }

  @Test void requiredOptionNumbersMustBeProvidedOnNewWrites() throws Exception {
    var mapper = new com.fasterxml.jackson.databind.ObjectMapper();
    String option = """
      {"id":"extras","nameAr":"إضافات","nameEn":"Extras","type":"multiple","maxChoices":1,
       "choices":[{"id":"sauce","nameAr":"صوص","nameEn":"Sauce"%s}]%s}
      """;
    var noMinimum = mapper.readValue(option.formatted(",\"priceDelta\":0", ""), ProductOption.class);
    var noPrice = mapper.readValue(option.formatted("", ",\"minChoices\":0"), ProductOption.class);
    assertThrows(IllegalArgumentException.class, () -> ProductOption.validate(List.of(noMinimum)));
    assertThrows(IllegalArgumentException.class, () -> ProductOption.validate(List.of(noPrice)));
    assertEquals(0, noMinimum.minChoices());
    assertEquals(0, noPrice.choices().getFirst().priceDelta());

    var complete = mapper.readValue(option.formatted(",\"priceDelta\":0", ",\"minChoices\":0"), ProductOption.class);
    assertEquals(List.of(complete), ProductOption.validate(List.of(complete)));
  }

  @Test void savesOptionsPublishesThemAndPreservesThemForLegacyUpdates(){
    var repository=mock(RestaurantRepository.class);
    var menus=mock(MenuItemRepository.class);
    var restaurant=new RestaurantEntity("r","Kitchen","burger","New","30 min",0,"burger");
    when(repository.findById("r")).thenReturn(Optional.of(restaurant));
    var service=new RestaurantService(repository,menus,mock(RestaurantCategoryService.class));
    var options=List.of(new ProductOption("size","الحجم","Size","single",true,0,1,List.of(new ProductOption.Choice("large","كبير","Large",25))));
    var response=service.addMenuItem("r",new SaveMenuItemRequest("Burger","",100,null,null,options));
    assertEquals(options,response.options());
    assertEquals(options,service.findById("r").menu().getFirst().options());
    var item=restaurant.getMenu().getFirst();
    when(menus.findById(item.getId())).thenReturn(Optional.of(item));
    assertEquals(options,service.updateMenuItem("r",item.getId(),new SaveMenuItemRequest("Burger","updated",110)).options());
    assertTrue(service.updateMenuItem("r",item.getId(),new SaveMenuItemRequest("Burger","",110,null,null,List.of())).options().isEmpty());
  }
}
