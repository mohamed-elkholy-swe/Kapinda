CREATE TABLE service_fee_settings (
  id integer PRIMARY KEY CHECK (id = 1),
  mode varchar(10) NOT NULL,
  amount integer NOT NULL
);
INSERT INTO service_fee_settings VALUES (1, 'FREE', 0);

ALTER TABLE orders ADD COLUMN service_fee integer NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN delivery_discount integer NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN delivered_at timestamp with time zone;
ALTER TABLE discount_codes ADD COLUMN target varchar(10) NOT NULL DEFAULT 'ITEMS';
