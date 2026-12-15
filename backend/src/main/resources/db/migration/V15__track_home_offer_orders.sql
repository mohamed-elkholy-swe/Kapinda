CREATE TABLE home_offer_usage (
  offer_id VARCHAR(36) PRIMARY KEY,
  order_count BIGINT NOT NULL CHECK (order_count > 0)
);
