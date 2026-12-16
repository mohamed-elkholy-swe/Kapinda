package com.deliveryapp.config;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Service;

@Service
public class HomeSettingsService {
  private final HomeSettingsRepository repository;
  private final ObjectMapper mapper;
  private final com.deliveryapp.restaurant.RestaurantRepository restaurants;
  private HomeOfferUsage usage;

  @org.springframework.beans.factory.annotation.Autowired
  void setUsage(HomeOfferUsage usage) {
    this.usage = usage;
  }
  public HomeSettingsService(HomeSettingsRepository repository,ObjectMapper mapper,com.deliveryapp.restaurant.RestaurantRepository restaurants) {
    this.repository=repository;
    this.mapper=mapper;
    this.restaurants=restaurants;
  }
  // Settings and offers share a singleton row. Lock it before reading a snapshot for a write.
  public HomeSettingsController.Settings getForUpdate() throws JsonProcessingException {
    repository.lockSingleton();
    return get();
  }

  public HomeSettingsController.Settings get() throws JsonProcessingException {
    var saved=repository.findById(1L);
    return saved.isPresent()?mapper.readValue(saved.get().getContent(),HomeSettingsController.Settings.class):HomeSettingsController.DEFAULT;
  }
  public boolean ordersPaused() {
    try {
      return Boolean.FALSE.equals(get().ordersEnabled());
    } catch (JsonProcessingException exception) {
      throw new java.io.UncheckedIOException("Could not load ordering settings", exception);
    }
  }

  public void save(HomeSettingsController.Settings settings) throws JsonProcessingException {
    for (var offer : settings.offers()) {
      if (offer.restaurantId() != null && !restaurants.existsById(offer.restaurantId()))
        throw new IllegalArgumentException("Offer restaurant not found");
      if (offer.startDate() != null && offer.endDate() != null && offer.endDate().isBefore(offer.startDate()))
        throw new IllegalArgumentException("Offer end date cannot be before its start date");
      if (offer.maxOrders() != null && (offer.maxOrders() < 1 || offer.id() == null || offer.id().isBlank()
          || offer.discountPercent() == null || offer.restaurantId() == null))
        throw new IllegalArgumentException("Set a positive order limit on a store discount");
    }
    repository.save(new HomeSettingsEntity(mapper.writeValueAsString(settings)));
  }
  public HomeSettingsController.Settings replaceOffers(List<HomeSettingsController.Offer> offers,
      List<HomeSettingsController.Offer> previousOffers, String restaurantId, String publishId)
      throws JsonProcessingException {
    var current = getForUpdate();
    if (!offersFor(current, restaurantId).equals(previousOffers)) {
      throw new org.springframework.web.server.ResponseStatusException(
          org.springframework.http.HttpStatus.CONFLICT, "Offers changed. Reload before saving.");
    }
    var ids = new java.util.HashSet<String>();
    for (var offer : offers) {
      if (offer.discountPercent() != null && offer.restaurantId() == null)
        throw new IllegalArgumentException("Select a store for this discount");
      if (restaurantId != null && !restaurantId.equals(offer.restaurantId()))
        throw new IllegalArgumentException("Offers must belong to the managed store");
      if (offer.id() != null && !ids.add(offer.id()))
        throw new IllegalArgumentException("Duplicate offer");
      boolean existingSelection = previousOffers.stream().anyMatch(previous ->
          java.util.Objects.equals(previous.restaurantId(), offer.restaurantId())
              && previous.itemIds().equals(offer.itemIds()));
      if (!offer.itemIds().isEmpty() && !existingSelection) {
        if (offer.restaurantId() == null) throw new IllegalArgumentException("Select a store for these items");
        var store = restaurants.findById(offer.restaurantId())
            .orElseThrow(() -> new IllegalArgumentException("Offer store not found"));
        var available = store.getMenu().stream().filter(com.deliveryapp.restaurant.MenuItemEntity::isActive)
            .map(com.deliveryapp.restaurant.MenuItemEntity::getId).collect(java.util.stream.Collectors.toSet());
        if (!available.containsAll(offer.itemIds()) || new java.util.HashSet<>(offer.itemIds()).size() != offer.itemIds().size())
          throw new IllegalArgumentException("Select distinct, active items from this store");
      }
    }
    if (publishId != null && (current.offers().stream().anyMatch(offer -> publishId.equals(offer.id()))
        || offers.stream().noneMatch(offer -> publishId.equals(offer.id()) && !offer.hidden()
            && offer.restaurantId() != null && offer.discountPercent() != null)))
      throw new IllegalArgumentException("Select a store and enter a discount percentage for the new offer");

    var nextOffers = new ArrayList<HomeSettingsController.Offer>();
    if (restaurantId != null) {
      var replacements = offers.iterator();
      for (var offer : current.offers()) {
        if (!restaurantId.equals(offer.restaurantId())) nextOffers.add(offer);
        else if (replacements.hasNext()) nextOffers.add(replacements.next());
      }
      replacements.forEachRemaining(nextOffers::add);
    } else {
      nextOffers.addAll(offers);
    }
    if (nextOffers.size() > 100) throw new IllegalArgumentException("Kapinda can store up to 100 home offers");
    if (nextOffers.stream().map(HomeSettingsController.Offer::id).filter(java.util.Objects::nonNull).distinct().count()
        != nextOffers.stream().filter(offer -> offer.id() != null).count())
      throw new IllegalArgumentException("Duplicate offer");
    var next = current.withOffers(nextOffers);
    save(next);
    return next;
  }

  HomeSettingsController.Settings publicSettings() throws JsonProcessingException {
    var settings = get();
    return settings.withOffers(availableOffers(settings.offers(), LocalDate.now(ZoneId.of("Africa/Cairo"))));
  }

  public List<HomeSettingsController.Offer> pricingOffers(LocalDate date) {
    try {
      return availableOffers(get().offers(), date);
    } catch (JsonProcessingException exception) {
      throw new java.io.UncheckedIOException("Could not load offer pricing", exception);
    }
  }

  private List<HomeSettingsController.Offer> availableOffers(List<HomeSettingsController.Offer> offers, LocalDate date) {
    var eligible = offers.stream().filter(offer -> withinSchedule(offer, date)).toList();
    var limits = eligible.stream().filter(offer -> offer.maxOrders() != null)
        .map(HomeSettingsController.Offer::id).toList();
    Map<String, Long> counts = limits.isEmpty() ? Map.of() : usage.counts(limits);
    return eligible.stream().filter(offer -> offer.maxOrders() == null
        || counts.getOrDefault(offer.id(), 0L) < offer.maxOrders()).toList();
  }

  private static boolean withinSchedule(HomeSettingsController.Offer offer, LocalDate date) {
    return !offer.hidden() && (offer.startDate() == null || !date.isBefore(offer.startDate()))
        && (offer.endDate() == null || !date.isAfter(offer.endDate()));
  }

  public static Optional<HomeSettingsController.Offer> bestOffer(List<HomeSettingsController.Offer> offers,
      String restaurantId, String itemId) {
    return offers.stream().filter(offer -> !offer.hidden() && offer.discountPercent() != null
        && restaurantId.equals(offer.restaurantId())
        && (offer.itemIds().isEmpty() || offer.itemIds().contains(itemId)))
        .max(Comparator.comparingInt(HomeSettingsController.Offer::discountPercent));
  }

  public void recordOrderUsage(Collection<HomeSettingsController.Offer> offers, LocalDate date) {
    try {
      // Read the locked row as a scalar to avoid reusing checkout's earlier managed entity.
      var content = repository.lockLatestContent().orElseThrow();
      var current = mapper.readValue(content, HomeSettingsController.Settings.class).offers();
      for (var applied : offers) {
        var offer = current.stream().filter(row -> applied.id().equals(row.id()) && withinSchedule(row, date)
            && java.util.Objects.equals(applied.discountPercent(), row.discountPercent())
            && java.util.Objects.equals(applied.restaurantId(), row.restaurantId())
            && applied.itemIds().equals(row.itemIds())).findFirst().orElse(null);
        if (offer == null || !usage.record(offer.id(), offer.maxOrders()))
          throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT,
              "Price changed. An offer is no longer available. Review the updated basket and try again.");
      }
    } catch (JsonProcessingException exception) {
      throw new java.io.UncheckedIOException("Could not record offer usage", exception);
    }
  }

  List<HomeSettingsController.Offer> offersFor(HomeSettingsController.Settings settings, String restaurantId) {
    return restaurantId == null ? settings.offers() : settings.offers().stream()
        .filter(offer -> restaurantId.equals(offer.restaurantId())).toList();
  }

  // Called in the same transaction as the notification broadcast.
  public HomeSettingsController.Settings publish(String kind,String titleAr,String titleEn,String messageAr,String messageEn,String restaurantId) throws JsonProcessingException {
    var current=getForUpdate();
    var next=current;
    if ("OFFER".equals(kind)) {
      if(titleAr.length()>100 || titleEn.length()>100 || messageAr.length()>250 || messageEn.length()>250)
        throw new IllegalArgumentException("Offers require titles up to 100 and messages up to 250 characters");
      var offers=new ArrayList<>(current.offers());
      var offer=new HomeSettingsController.Offer(titleAr,titleEn,messageAr,messageEn,restaurantId);
      if(!offers.contains(offer)) {
        if(offers.size()>=6) throw new IllegalArgumentException("Remove an existing offer before publishing another (maximum 6)");
        offers.add(0,offer);
      }
      next=current.withOffers(offers);
    } else if ("ALERT".equals(kind)) {
      if(messageAr.length()>300 || messageEn.length()>300)
        throw new IllegalArgumentException("Alert messages must be at most 300 characters");
      next=new HomeSettingsController.Settings(messageAr,messageEn,current.offers(),current.groceriesComingSoon(),current.pharmacyComingSoon(),true,current.restaurantsComingSoon(),current.ordersEnabled());
    }
    if(!next.equals(current)) save(next);
    return next;
  }
}
