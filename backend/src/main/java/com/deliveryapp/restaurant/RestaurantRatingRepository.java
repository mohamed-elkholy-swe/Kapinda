package com.deliveryapp.restaurant;

import java.time.Instant;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Slice;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RestaurantRatingRepository extends JpaRepository<RestaurantRatingEntity, String> {
  interface FeedbackRow {
    int getStars();
    String getFeedback();
    Instant getUpdatedAt();
    String getCustomerName();
  }

  Optional<RestaurantRatingEntity> findByRestaurantIdAndCustomerUid(String restaurantId, String customerUid);
  long countByRestaurantId(String restaurantId);
  @Query("""
    select r.stars as stars, r.feedback as feedback, r.updatedAt as updatedAt,
      nullif(trim(a.displayName), '') as customerName
    from RestaurantRatingEntity r
    left join AccountEntity a on a.uid = r.customerUid
      and a.status <> com.deliveryapp.account.AccountStatus.REMOVED
    where r.restaurant.id = :id and r.feedback is not null and trim(r.feedback) <> ''
    order by r.updatedAt desc, r.id desc
    """)
  Slice<FeedbackRow> publicFeedback(@Param("id") String id, Pageable pageable);
  @Query("select avg(r.stars) from RestaurantRatingEntity r where r.restaurant.id = :id")
  Double averageForRestaurant(@Param("id") String id);
}
