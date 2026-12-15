DROP TABLE discount_code_stores;
ALTER TABLE discount_codes DROP COLUMN target;
ALTER TABLE discount_codes ADD COLUMN mode varchar(10) NOT NULL DEFAULT 'FIXED';
ALTER TABLE discount_codes ADD CONSTRAINT discount_codes_mode_check
  CHECK (mode IN ('FIXED', 'PERCENTAGE') AND (mode <> 'PERCENTAGE' OR amount BETWEEN 1 AND 100));
