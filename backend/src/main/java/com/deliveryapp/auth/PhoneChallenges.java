package com.deliveryapp.auth;
import java.time.Instant;
import java.util.Optional;
import org.springframework.data.jpa.repository.*;
public interface PhoneChallenges extends JpaRepository<PhoneChallenge,String> {
  long countByPhoneHashAndCreatedAtAfter(String phoneHash, Instant after);
  long countByCreatedAtAfter(Instant after);
  @Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
  @Query("select c from PhoneChallenge c where c.id = :id")
  Optional<PhoneChallenge> lock(@org.springframework.data.repository.query.Param("id") String id);
}
