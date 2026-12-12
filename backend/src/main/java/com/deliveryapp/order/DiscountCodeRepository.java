package com.deliveryapp.order;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

interface DiscountCodeRepository extends JpaRepository<DiscountCode, String> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  Optional<DiscountCode> findByCode(String code);
}
