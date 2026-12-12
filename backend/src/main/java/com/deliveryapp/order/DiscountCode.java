package com.deliveryapp.order;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.Set;

@Entity
@Table(name = "discount_codes")
class DiscountCode {
  @Id
  @Column(length = 32)
  String code;
  @Column(nullable = false)
  int amount;
  @Column(nullable = false)
  int usageLimit;
  @Column(nullable = false)
  int used;
  @Column(nullable = false)
  LocalDate startsOn;
  @Column(nullable = false)
  LocalDate endsOn;
  @ElementCollection
  @CollectionTable(name = "discount_code_stores", joinColumns = @JoinColumn(name = "code"))
  @Column(name = "restaurant_id", nullable = false)
  Set<String> storeIds = new HashSet<>();

  protected DiscountCode() {}

  DiscountCode(String code, int amount, int usageLimit, LocalDate startsOn, LocalDate endsOn, Set<String> storeIds) {
    this.code = code;
    this.amount = amount;
    this.usageLimit = usageLimit;
    this.startsOn = startsOn;
    this.endsOn = endsOn;
    this.storeIds.addAll(storeIds);
  }
}
