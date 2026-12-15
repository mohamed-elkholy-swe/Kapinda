package com.deliveryapp.order;

import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Locale;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
class DiscountCodes {
  enum Mode { FIXED, PERCENTAGE }

  record Create(@NotBlank @Size(max = 32) String code, @Min(1) int amount, @Min(1) int usageLimit,
                @NotNull LocalDate startsOn, @NotNull LocalDate endsOn, @NotNull Mode mode) {}
  record Check(@NotBlank @Size(max = 32) String code) {}
  record Preview(String code, int amount, Mode mode) {}
  record Details(String code, int amount, int usageLimit, int used, LocalDate startsOn, LocalDate endsOn, Mode mode) {
    static Details from(DiscountCode item) {
      return new Details(item.code, item.amount, item.usageLimit, item.used, item.startsOn, item.endsOn, item.mode);
    }
  }

  private static final ZoneId CAIRO = ZoneId.of("Africa/Cairo");
  private final DiscountCodeRepository repository;

  @jakarta.persistence.PersistenceContext
  private jakarta.persistence.EntityManager entityManager;

  DiscountCodes(DiscountCodeRepository repository) {
    this.repository = repository;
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
    if (request.mode() == Mode.PERCENTAGE && request.amount() > 100) {
      throw new IllegalArgumentException("The delivery discount percentage must be between 1 and 100.");
    }
    if (repository.existsById(code)) throw duplicate();
    try {
      var item = new DiscountCode(code, request.amount(), request.usageLimit(),
        request.startsOn(), request.endsOn(), request.mode());
      entityManager.persist(item);
      entityManager.flush();
      return Details.from(item);
    } catch (org.hibernate.exception.ConstraintViolationException exception) {
      throw duplicate();
    }
  }

  @Transactional(readOnly = true)
  public Preview preview(Check request) {
    var item = repository.findById(normalize(request.code())).orElseThrow(DiscountCodes::invalid);
    validate(item, LocalDate.now(CAIRO));
    return new Preview(item.code, item.amount, item.mode);
  }

  @Transactional(propagation = org.springframework.transaction.annotation.Propagation.MANDATORY)
  public int redeem(String code, int deliveryFee, Integer expectedDiscount, LocalDate today) {
    var item = repository.findByCode(normalize(code)).orElseThrow(DiscountCodes::invalid);
    validate(item, today);
    int amount = item.mode == Mode.PERCENTAGE
      ? (int) ((deliveryFee * (long) item.amount + 50) / 100)
      : Math.min(deliveryFee, item.amount);
    if (amount <= 0 || expectedDiscount == null || expectedDiscount != amount) throw invalid();
    item.used++;
    return amount;
  }

  static void validate(DiscountCode item, LocalDate date) {
    if (item.used >= item.usageLimit || date.isBefore(item.startsOn) || date.isAfter(item.endsOn)) throw invalid();
  }

  static String normalize(String code) {
    return code.strip().toUpperCase(Locale.ROOT);
  }

  private static ResponseStatusException invalid() {
    return new ResponseStatusException(HttpStatus.CONFLICT, "This discount code is invalid, expired, or has reached its usage limit.");
  }

  private static ResponseStatusException duplicate() {
    return new ResponseStatusException(HttpStatus.CONFLICT, "This discount code already exists.");
  }
}
