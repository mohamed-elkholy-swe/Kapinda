package com.deliveryapp.order;
import com.deliveryapp.restaurant.*;
import com.deliveryapp.account.AccountRepository;
import java.time.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
class OfferPricingTest {
  @Test void dateBoundariesAndPricesAreValidated() {
    var item=new MenuItemEntity("i","Burger","",200);
    var start=LocalDate.of(2026,12,10);
    assertThrows(IllegalArgumentException.class,()->item.setOffer(200,null,null));
    assertThrows(IllegalArgumentException.class,()->item.setOffer(0,null,null));
    assertThrows(IllegalArgumentException.class,()->item.setOffer(150,start,start.minusDays(1)));
    item.setOffer(150,start,start);
    assertEquals(200,item.effectivePrice(start.minusDays(1)));
    assertEquals(150,item.effectivePrice(start));
    assertEquals(200,item.effectivePrice(start.plusDays(1)));
    item.setOffer(null,null,null);
    assertEquals(200,item.effectivePrice(start));
  }
  @Test void percentageOfferAppliesToConfiguredPricesAcrossInclusiveDates() {
    var item = new MenuItemEntity("i", "Burger", "", 100);
    var date = LocalDate.of(2026, 12, 10);
    assertThrows(IllegalArgumentException.class, () -> item.setPercentageOffer(20, null, date));
    assertThrows(IllegalArgumentException.class, () -> item.setPercentageOffer(20, date, date.minusDays(1)));
    item.setPercentageOffer(20, date, date);
    assertEquals(80, item.configuredPrice(date, 0));
    assertEquals(104, item.configuredPrice(date, 30));
    assertEquals(130, item.configuredPrice(date.plusDays(1), 30));
    item.setActive(false);
    assertEquals(130, item.configuredPrice(date, 30));
  }

  @Test void fullSizePriceReplacesBaseBeforeAddOnsAndPercentageDiscount() {
    var size = new ProductOption("size", "الحجم", "Size", "size", true, 0, 1,
      List.of(new ProductOption.Choice("large", "كبير", "Large", 0, 130)));
    var addons = new ProductOption("extras", "إضافات", "Extras", "multiple", false, 0, 1,
      List.of(new ProductOption.Choice("cheese", "جبنة", "Cheese", 20)));
    var options = ProductOption.validate(List.of(size, addons));
    var configured = ProductConfiguration.price(options, List.of(
      new ProductSelection("size", List.of("large"), null),
      new ProductSelection("extras", List.of("cheese"), null)));
    var item = new MenuItemEntity("i", "Burger", "", 100);
    var date = LocalDate.of(2026, 12, 10);
    assertEquals(150, item.configuredPrice(date, configured.extra(), configured.sizePrice()));
    item.setPercentageOffer(20, date, date);
    assertEquals(120, item.configuredPrice(date, configured.extra(), configured.sizePrice()));
    assertThrows(IllegalArgumentException.class, () -> ProductOption.validate(List.of(size, size)));
  }

  @Test void checkoutUsesDiscountAndRejectsStaleBasketPrice() {
    var restaurants=mock(RestaurantService.class);
    var orders=mock(OrderRepository.class);
    var areas=mock(DeliveryAreaRepository.class);
    var restaurant=new RestaurantEntity("r","Kitchen","food","New","30 min",0,"food");
    var item=new MenuItemEntity("i","Burger","",200);
    item.setOffer(150,null,null);
    when(restaurants.findEntityById("r")).thenReturn(restaurant);
    when(restaurants.findMenuItemEntity("r","i")).thenReturn(item);
    var area=new DeliveryArea();
    area.update("City",18);
    when(areas.findByName("City")).thenReturn(Optional.of(area));
    when(orders.save(any())).thenAnswer(i->i.getArgument(0));
    var service=new OrderService(restaurants,orders,mock(AccountRepository.class),areas,Clock.fixed(Instant.parse("2026-12-10T16:00:00Z"),ZoneOffset.UTC));
    var request=new CreateOrderRequest("Customer","01012345678","Full street address","City",List.of(new CreateOrderItemRequest("r","i",2,List.of(),150)));
    assertEquals(300,service.create("buyer",request).subtotal());
    item.setOffer(null,null,null);
    assertThrows(org.springframework.web.server.ResponseStatusException.class,()->service.create("buyer",request));
    verify(orders,times(1)).save(any());
  }
}
