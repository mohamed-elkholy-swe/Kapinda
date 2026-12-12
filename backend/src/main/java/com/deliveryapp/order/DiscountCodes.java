package com.deliveryapp.order;

import com.deliveryapp.restaurant.RestaurantService;
import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
class DiscountCodes {
  record Create(@NotBlank @Size(max = 32) String code, @Min(1) int amount, @Min(1) int usageLimit,
                @NotNull LocalDate startsOn, @NotNull LocalDate endsOn,
                @NotNull @Size(max = 500) Set<@NotBlank String> storeIds) {}
  record Check(@NotBlank @Size(max = 32) String code,
               @NotEmpty @Size(max = 100) Set<@NotBlank String> storeIds) {}
  record Preview(String code, int amount) {}
  record Details(String code, int amount, int usageLimit, int used, LocalDate startsOn, LocalDate endsOn, Set<String> storeIds) {
    static Details from(DiscountCode item) {
      return new Details(item.code, item.amount, item.usageLimit, item.used, item.startsOn, item.endsOn, Set.copyOf(item.storeIds));
    }
  }

  private static final ZoneId CAIRO = ZoneId.of("Africa/Cairo");
  private final DiscountCodeRepository repository;
  private final RestaurantService restaurants;

  DiscountCodes(DiscountCodeRepository repository, RestaurantService restaurants) {
    this.repository = repository;
    this.restaurants = restaurants;
  }

  @Transactional(readOnly = true)
  public List<Details> list() {
    return repository.findAll(Sort.by("code")).stream().map(Details::from).toList();
  }

  @Transactional
  public Details create(Create request) {
    String code = normalize(request.code());
    if (!code.matches("[A-Z0-9_-]{1,32}")) {
      throw new IllegalArgumentException("Use letters, numbers, hyphens or underscores for the code.");
    }
    if (request.endsOn().isBefore(request.startsOn())) {
      throw new IllegalArgumentException("End date must be on or after the start date.");
    }
    for (String storeId : request.storeIds()) restaurants.findEntityById(storeId);
    if (repository.existsById(code)) throw duplicate();
    try {
      // Persist as a new entity so concurrent creates cannot replace an existing code.
      return Details.from(insert(new DiscountCode(code, request.amount(), request.usageLimit(),
        request.startsOn(), request.endsOn(), request.storeIds())));
    } catch (org.hibernate.exception.ConstraintViolationException exception) {
      throw duplicate();
    }
  }

  @jakarta.persistence.PersistenceContext
  private jakarta.persistence.EntityManager entityManager;

  private DiscountCode insert(DiscountCode item) {
    entityManager.persist(item);
    entityManager.flush();
    return item;
  }

  @Transactional(readOnly = true)
  public Preview preview(Check request) {
    var item = repository.findById(normalize(request.code())).orElseThrow(DiscountCodes::invalid);
    validate(item, request.storeIds(), LocalDate.now(CAIRO));
    return new Preview(item.code, item.amount);
  }

  @Transactional(propagation = org.springframework.transaction.annotation.Propagation.MANDATORY)
  public Preview redeem(String code, Collection<String> stores, int subtotal, Integer expectedDiscount, LocalDate today) {
    var item = repository.findByCode(normalize(code)).orElseThrow(DiscountCodes::invalid);
    validate(item, stores, today);
    int amount = Math.min(subtotal, item.amount);
    if (amount <= 0 || expectedDiscount == null || expectedDiscount != amount) throw invalid();
    item.used++;
    return new Preview(item.code, amount);
  }

  static void validate(DiscountCode item, Collection<String> stores, LocalDate date) {
    if (item.used >= item.usageLimit || date.isBefore(item.startsOn) || date.isAfter(item.endsOn)
        || stores.isEmpty() || (!item.storeIds.isEmpty() && !item.storeIds.containsAll(stores))) throw invalid();
  }

  private static String normalize(String code) {
    return code.strip().toUpperCase(Locale.ROOT);
  }

  private static ResponseStatusException invalid() {
    return new ResponseStatusException(HttpStatus.CONFLICT,
      "This discount code is invalid, unavailable, or does not cover every store in your basket.");
  }

  private static ResponseStatusException duplicate() {
    return new ResponseStatusException(HttpStatus.CONFLICT, "This discount code already exists.");
  }
}
