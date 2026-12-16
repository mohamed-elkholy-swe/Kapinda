package com.deliveryapp.restaurant;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import jakarta.validation.Validation;

class GoogleMapsLocationTest {
  @Test void readsExplicitPickupPinsWithoutUsingTheMapCenter() {
    var pin = new GoogleMapsLocation.Coordinates(30.19, 31.13);
    assertEquals(pin, GoogleMapsLocation.coordinates("https://www.google.com/maps/search/?api=1&query=30.19%2C31.13"));
    assertEquals(pin, GoogleMapsLocation.coordinates("https://www.google.com/maps/place/Kitchen/@30.17,31.11,15z/data=!3d30.19!4d31.13"));
    assertNull(GoogleMapsLocation.coordinates("https://www.google.com/maps/@30.17,31.11,15z"));
    assertNull(GoogleMapsLocation.coordinates("https://maps.app.goo.gl/example"));
    assertNull(GoogleMapsLocation.coordinates("https://www.google.com/maps?q=91,31.13"));
  }
  @Test void acceptsGoogleShareLinksAndRejectsOtherHosts() {
    assertTrue(GoogleMapsLocation.isValid("https://maps.app.goo.gl/example"));
    assertTrue(GoogleMapsLocation.isValid("https://www.google.com/maps/place/Example"));
    assertFalse(GoogleMapsLocation.isValid("https://maps.app.goo.gl.evil.test/example"));
    assertFalse(GoogleMapsLocation.isValid("https://www.google.com/url?q=evil"));
  }
  @Test void restaurantRequestsRequireBilingualDetailsAndPickupCoordinates() {
    try(var factory=Validation.buildDefaultValidatorFactory()) {
      var validator=factory.getValidator();
      var legacy = new SaveRestaurantRequest(null, null, "food", "30 min", 0, null, null, null,
        null, null, null, null, null, null, null, null);
      assertTrue(validator.validate(legacy).stream().anyMatch(v->v.getPropertyPath().toString().equals("addressAr")));
      assertTrue(validator.validate(legacy).stream().anyMatch(v->v.getPropertyPath().toString().equals("addressEn")));
      var missing = validator.validate(legacy).stream()
        .map(violation -> violation.getPropertyPath().toString()).toList();
      assertTrue(missing.containsAll(java.util.List.of("nameAr", "nameEn", "latitude", "longitude",
        "openingTime", "closingTime", "photoUrl")));
      var valid = RestaurantRequests.valid("food");
      assertTrue(validator.validate(valid).isEmpty());
      assertTrue(validator.validateValue(SaveRestaurantRequest.class, "nameAr", "101").isEmpty());
      assertTrue(validator.validateValue(SaveRestaurantRequest.class, "nameEn", "101").isEmpty());
    }
  }
}
