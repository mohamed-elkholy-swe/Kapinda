ALTER TABLE orders ADD COLUMN IF NOT EXISTS cancellation_reason varchar(500);
