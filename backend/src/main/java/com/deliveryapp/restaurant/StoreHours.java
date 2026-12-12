package com.deliveryapp.restaurant;

import java.time.Clock;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;

public final class StoreHours {
  private StoreHours() {}
  public static boolean isOpen(RestaurantDetails details, Clock clock) {
    if (details == null || details.openingTime == null || details.closingTime == null) return true;
    try {
      var start = LocalTime.parse(details.openingTime);
      var end = LocalTime.parse(details.closingTime);
      if (start.equals(end)) return true;
      var now = LocalTime.now(clock.withZone(ZoneId.of("Africa/Cairo")));
      return start.isBefore(end) ? !now.isBefore(start) && now.isBefore(end)
          : !now.isBefore(start) || now.isBefore(end);
    } catch (DateTimeParseException ignored) {
      return true;
    }
  }
}
