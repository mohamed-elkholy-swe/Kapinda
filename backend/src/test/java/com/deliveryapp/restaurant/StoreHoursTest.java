package com.deliveryapp.restaurant;
import java.time.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
class StoreHoursTest {
  private Clock at(String utc){
    return Clock.fixed(Instant.parse(utc),ZoneOffset.UTC);
  }
  @Test void handlesCairoOvernightAndExactClosingBoundary(){
    var details=new RestaurantDetails();
    details.openingTime="16:00";
    details.closingTime="04:00";
    assertTrue(StoreHours.isOpen(details,at("2026-12-11T14:00:00Z")));
    assertTrue(StoreHours.isOpen(details,at("2026-12-12T01:59:00Z")));
    assertFalse(StoreHours.isOpen(details,at("2026-12-12T02:00:00Z")));
    details.openingTime="10:00";
    details.closingTime="18:00";
    assertTrue(StoreHours.isOpen(details,at("2026-12-11T08:00:00Z")));
    assertFalse(StoreHours.isOpen(details,at("2026-12-11T16:00:00Z")));
    details.closingTime=null;
    assertTrue(StoreHours.isOpen(details,at("2026-12-11T16:00:00Z")));
  }
}
