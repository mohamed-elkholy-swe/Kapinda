package com.deliveryapp.order;
import com.deliveryapp.restaurant.*;
import com.deliveryapp.account.AccountRepository;
import java.time.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class OrderOptionsTest {
  @Test void persistsNotesAndPricedSelectionsAndExposesThemToCustomerHistory() {
    var restaurants=mock(RestaurantService.class);
    var orders=mock(OrderRepository.class);
    var areas=mock(DeliveryAreaRepository.class);
    var restaurant=new RestaurantEntity("r","Kitchen","food","New","30 min",0,"food");
    var item=new MenuItemEntity("item","Burger","",100);
    item.setOptions(List.of(new ProductOption("size","الحجم","Size","single",true,0,1,List.of(new ProductOption.Choice("large","كبير","Large",25)))));
    when(restaurants.findEntityById("r")).thenReturn(restaurant);
    when(restaurants.findMenuItemEntity("r","item")).thenReturn(item);
    var area=new DeliveryArea();
    area.update("City",18);
    when(areas.findByName("City")).thenReturn(Optional.of(area));
    when(orders.save(any())).thenAnswer(i->i.getArgument(0));
    var service=new OrderService(restaurants,orders,mock(AccountRepository.class),areas,Clock.fixed(Instant.parse("2026-12-10T16:00:00Z"),ZoneOffset.UTC));
    var request=new CreateOrderRequest("Customer","01012345678","Full street address","City",List.of(new CreateOrderItemRequest("r","item",2,List.of(new ProductSelection("size",List.of("large"),null)))),"  Call on arrival  ");
    var response=service.create("buyer",request);
    assertEquals(250,response.subtotal());
    assertEquals(268,response.total());
    assertEquals("Call on arrival",response.notes());
    assertEquals(125,response.items().getFirst().unitPrice());
    assertTrue(response.items().getFirst().selectedOptions().contains("Large"));
    item.setOptions(List.of());
    assertTrue(response.items().getFirst().selectedOptions().contains("Large"));
  }
}
