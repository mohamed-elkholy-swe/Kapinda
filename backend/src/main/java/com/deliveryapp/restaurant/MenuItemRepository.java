package com.deliveryapp.restaurant;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.LocalDate;
import java.util.List;

public interface MenuItemRepository extends JpaRepository<MenuItemEntity, String> {
  String ACTIVE_OFFERS = """
    SELECT m.* FROM menu_items m JOIN restaurants r ON r.id = m.restaurant_id
    WHERE m.active IS NOT FALSE AND r.active IS NOT FALSE
      AND (m.offer_percent > 0 OR (m.offer_price > 0 AND m.offer_price < m.price))
      AND (m.offer_start IS NULL OR m.offer_start <= :today)
      AND (m.offer_end IS NULL OR m.offer_end >= :today)
    """;

  @Query(value = ACTIVE_OFFERS + "ORDER BY m.offer_start DESC NULLS LAST, m.id", nativeQuery = true)
  List<MenuItemEntity> activeOffers(@Param("today") LocalDate today);

  @Query(value = ACTIVE_OFFERS + """
    AND m.offer_announcement_pending
    ORDER BY m.id LIMIT 10 FOR UPDATE OF m SKIP LOCKED
    """, nativeQuery = true)
  List<MenuItemEntity> claimOfferAnnouncements(@Param("today") LocalDate today);
}
