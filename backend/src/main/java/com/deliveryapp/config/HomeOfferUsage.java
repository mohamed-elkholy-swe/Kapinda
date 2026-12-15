package com.deliveryapp.config;

import java.util.Collection;
import java.util.HashMap;
import java.util.Map;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
class HomeOfferUsage {
  private final NamedParameterJdbcTemplate jdbc;

  HomeOfferUsage(NamedParameterJdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  Map<String, Long> counts(Collection<String> ids) {
    if (ids.isEmpty()) return Map.of();
    return jdbc.query("SELECT offer_id, order_count FROM home_offer_usage WHERE offer_id IN (:ids)",
        Map.of("ids", ids), rows -> {
          var counts = new HashMap<String, Long>();
          while (rows.next()) counts.put(rows.getString("offer_id"), rows.getLong("order_count"));
          return counts;
        });
  }

  boolean record(String id, Integer maxOrders) {
    return jdbc.update("""
        INSERT INTO home_offer_usage (offer_id, order_count) VALUES (:id, 1)
        ON CONFLICT (offer_id) DO UPDATE SET order_count = home_offer_usage.order_count + 1
        WHERE home_offer_usage.order_count < :limit
        """, Map.of("id", id, "limit", maxOrders == null ? Long.MAX_VALUE : maxOrders.longValue())) == 1;
  }
}
