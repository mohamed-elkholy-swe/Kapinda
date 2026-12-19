package com.deliveryapp.order;

import com.deliveryapp.restaurant.GoogleMapsLocation;
import com.deliveryapp.restaurant.RestaurantService;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
class DeliveryRouting {
  private static final org.slf4j.Logger logger = org.slf4j.LoggerFactory.getLogger(DeliveryRouting.class);
  private static final int MAX_DELIVERY_METERS = 7000;
  record Pin(@NotNull @DecimalMin("-85") @DecimalMax("85") Double latitude,
             @NotNull @DecimalMin("-180") @DecimalMax("180") Double longitude) {
    boolean valid() {
      return latitude != null && longitude != null
        && Double.isFinite(latitude) && Math.abs(latitude) <= 85
        && Double.isFinite(longitude) && Math.abs(longitude) <= 180;
    }

    String coordinates() {
      return longitude + "," + latitude;
    }
  }

  record Request(@NotEmpty List<@jakarta.validation.constraints.NotBlank String> restaurantIds, @NotNull @Valid Pin destination) {}
  record Quote(int fee, double kilometers, String provider) {
    Quote(int fee, double kilometers) {
      this(fee, kilometers, "osrm");
    }
  }

  private final RestaurantService restaurants;
  private final ObjectMapper json;
  private final String baseUrl;
  private final String geoapifyKey;
  private final HttpClient http;

  DeliveryRouting(RestaurantService restaurants, ObjectMapper json, String baseUrl) {
    this(restaurants, json, baseUrl, "");
  }

  @org.springframework.beans.factory.annotation.Autowired
  DeliveryRouting(RestaurantService restaurants, ObjectMapper json,
      @Value("${kapinda.routing.base-url:}") String baseUrl,
      @Value("${kapinda.routing.geoapify-key:}") String geoapifyKey) {
    this(restaurants, json, baseUrl, geoapifyKey, HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build());
  }

  DeliveryRouting(RestaurantService restaurants, ObjectMapper json, String baseUrl, String geoapifyKey, HttpClient http) {
    this.restaurants = restaurants;
    this.json = json;
    this.baseUrl = baseUrl.strip().replaceAll("/+$", "");
    this.geoapifyKey = geoapifyKey.strip();
    this.http = http;
  }

  boolean configured() {
    return !geoapifyKey.isBlank() || !baseUrl.isBlank();
  }

  Quote quote(List<String> restaurantIds, Pin destination) {
    if (!destination.valid()) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a valid delivery pin. / اختر موقع توصيل صالح.");
    }
    if (!configured()) {
      throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
        "Delivery pricing has not been set up yet. / لم يتم إعداد حساب رسوم التوصيل بعد.");
    }
    var stops = new ArrayList<String>();
    for (String id : restaurantIds.stream().distinct().toList()) {
      var restaurant = restaurants.findEntityById(id);
      var details = restaurant.getDetails();
      var pickup = details == null ? null : new Pin(details.latitude, details.longitude);
      if (pickup != null && !pickup.valid()) {
        var coordinates = GoogleMapsLocation.coordinates(details.mapsUrl);
        if (coordinates != null) pickup = new Pin(coordinates.latitude(), coordinates.longitude());
      }
      if (pickup == null || !pickup.valid()) {
        throw new ResponseStatusException(HttpStatus.CONFLICT,
          "A pickup location is missing for " + restaurant.getName()
            + ". / موقع الاستلام غير محدد للمطعم " + restaurant.getName() + ".");
      }
      stops.add(pickup.coordinates());
    }
    stops.add(destination.coordinates());
    if (geoapifyKey.isBlank()) return requestRoute(stops, false);
    try {
      return requestRoute(stops, true);
    } catch (ResponseStatusException error) {
      if (baseUrl.isBlank() || Thread.currentThread().isInterrupted()
          || error.getStatusCode() != HttpStatus.SERVICE_UNAVAILABLE) throw error;
      return requestRoute(stops, false);
    }
  }

  private Quote requestRoute(List<String> stops, boolean geoapify) {
    String provider = geoapify ? "Geoapify" : "OSRM";
    var url = geoapify ? URI.create("https://api.geoapify.com/v1/routing?mode=drive&units=metric&waypoints="
      + URLEncoder.encode(stops.stream().map(stop -> "lonlat:" + stop).collect(java.util.stream.Collectors.joining("|")), StandardCharsets.UTF_8)
      + "&apiKey=" + URLEncoder.encode(geoapifyKey, StandardCharsets.UTF_8))
      : URI.create(baseUrl + "/route/v1/driving/" + String.join(";", stops) + "?overview=false");
    var request = HttpRequest.newBuilder(url).timeout(Duration.ofSeconds(6)).GET().build();
    try {
      var response = http.send(request, HttpResponse.BodyHandlers.ofString());
      if (response.statusCode() != 200 && response.statusCode() != 400) {
        logger.warn("Delivery routing provider {} returned HTTP {}", provider, response.statusCode());
        throw routingUnavailable();
      }
      var body = json.readTree(response.body());
      if ("NoRoute".equals(body.path("code").asText()) || "NoSegment".equals(body.path("code").asText())) {
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
          "No delivery route was found. Choose a different pin. / لم يتم العثور على طريق للتوصيل. اختر موقعًا آخر.");
      }
      if (!geoapify && !"Ok".equals(body.path("code").asText())) throw routingUnavailable();
      return readQuote(body, geoapify);
    } catch (IOException e) {
      logger.warn("Delivery routing provider {} failed: {}", provider, e.getClass().getSimpleName());
      throw routingUnavailable();
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw routingUnavailable();
    }
  }

  static Quote readQuote(com.fasterxml.jackson.databind.JsonNode body, boolean geoapify) {
    var distance = geoapify ? body.path("features").path(0).path("properties").path("distance")
      : body.path("routes").path(0).path("distance");
    if (!distance.isNumber() || !Double.isFinite(distance.asDouble()) || distance.asDouble() < 0) {
      throw routingUnavailable();
    }
    double meters = distance.asDouble();
    if (meters > MAX_DELIVERY_METERS) {
      throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
        "We don't deliver to this location yet. Choose a different delivery location."
          + " / لسه ما بنوصلش للموقع ده. اختار موقع توصيل تاني.");
    }
    return new Quote(feeForMeters(meters), meters / 1000, geoapify ? "geoapify" : "osrm");
  }

  static int feeForMeters(double meters) {
    return 20 + 5 * (int) Math.ceil(Math.max(0, meters - 2000) / 1000);
  }

  private static ResponseStatusException routingUnavailable() {
    return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
      "Delivery pricing is temporarily unavailable. Try again. / تعذر حساب رسوم التوصيل حاليًا. حاول مرة أخرى.");
  }
}
