package com.deliveryapp.restaurant;
import java.util.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
class ProductOptionsCatalogTest {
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
