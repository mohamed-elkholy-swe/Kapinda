package com.deliveryapp.order;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
@Table(name = "discount_codes")
class DiscountCode {
  @Id
  @Column(length = 32)
  String code;
  @Column(nullable = false)
  int amount;
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 10)
  DiscountCodes.Mode mode;
  @Column(nullable = false)
  int usageLimit;
  @Column(nullable = false)
  int used;
  @Column(nullable = false)
  LocalDate startsOn;
  @Column(nullable = false)
  LocalDate endsOn;

  protected DiscountCode() {}

  DiscountCode(String code, int amount, int usageLimit, LocalDate startsOn, LocalDate endsOn, DiscountCodes.Mode mode) {
    this.code = code;
    this.amount = amount;
    this.usageLimit = usageLimit;
    this.startsOn = startsOn;
    this.endsOn = endsOn;
    this.mode = mode;
  }
}
