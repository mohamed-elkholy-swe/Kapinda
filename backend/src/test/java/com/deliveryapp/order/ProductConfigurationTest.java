package com.deliveryapp.order;
import com.deliveryapp.restaurant.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class ProductConfigurationTest {
  private static final List<ProductOption> OPTIONS=List.of(
    new ProductOption("size","الحجم","Size","single",true,0,1,List.of(new ProductOption.Choice("small","صغير","Small",0),new ProductOption.Choice("large","كبير","Large",30))),
    new ProductOption("extras","إضافات","Extras","multiple",false,0,2,List.of(new ProductOption.Choice("cheese","جبنة","Cheese",10),new ProductOption.Choice("sauce","صوص","Sauce",5))),
    new ProductOption("instruction","تعليمات","Instruction","text",false,0,0,List.of()));
  @Test void serverPricesChoicesAndSnapshotsTheirLabelsAndText() {
    var priced=ProductConfiguration.price(OPTIONS,List.of(new ProductSelection("size",List.of("large"),null),new ProductSelection("extras",List.of("cheese","sauce"),null),new ProductSelection("instruction",null,"No onion")));
    var saved = OrderOptions.decode(priced.storedOptions());
    assertEquals("الحجم: كبير · إضافات: جبنة، صوص · تعليمات: No onion", saved.ar());
    assertEquals("Size: Large · Extras: Cheese, Sauce · Instruction: No onion", saved.en());
    assertEquals(priced.summary(), saved.summary());
    assertEquals(priced.summary(), OrderOptions.decode(priced.summary()).summary());
    assertEquals(45,priced.extra());
    assertTrue(priced.summary().contains("Large"));
    assertTrue(priced.summary().contains("No onion"));
  }
  @Test void rejectsMissingRequiredOptionsUnknownChoicesAndDuplicateSelections() {
    assertThrows(IllegalArgumentException.class,()->ProductConfiguration.price(OPTIONS,List.of()));
    assertThrows(IllegalArgumentException.class,()->ProductConfiguration.price(OPTIONS,List.of(new ProductSelection("size",List.of("small","large"),null))));
    assertThrows(IllegalArgumentException.class,()->ProductConfiguration.price(OPTIONS,List.of(new ProductSelection("size",List.of("fake"),null))));
    assertThrows(IllegalArgumentException.class,()->ProductConfiguration.price(OPTIONS,List.of(new ProductSelection("size",List.of("small"),null),new ProductSelection("size",List.of("large"),null))));
    assertThrows(IllegalArgumentException.class,()->ProductConfiguration.price(OPTIONS,List.of(new ProductSelection("size",List.of("small"),null),new ProductSelection("extras",List.of("cheese","cheese"),null))));
    assertThrows(IllegalArgumentException.class,()->ProductConfiguration.price(List.of(),List.of(new ProductSelection("fake",List.of(),null))));
    assertEquals(0,ProductConfiguration.price(null,null).extra());
  }
  @Test void validatesCatalogAndRoundTripsStoredOptions() {
    assertEquals(OPTIONS,ProductOption.validate(OPTIONS));
    var converter=new ProductOptionsConverter();
    assertEquals(OPTIONS,converter.convertToEntityAttribute(converter.convertToDatabaseColumn(OPTIONS)));
    assertThrows(IllegalArgumentException.class,()->ProductOption.validate(List.of(new ProductOption("bad","حجم","Size","single",true,0,2,OPTIONS.getFirst().choices()))));
    assertThrows(IllegalArgumentException.class,()->ProductOption.validate(List.of(new ProductOption("bad","","Size","text",false,0,0,List.of()))));
  }
}
