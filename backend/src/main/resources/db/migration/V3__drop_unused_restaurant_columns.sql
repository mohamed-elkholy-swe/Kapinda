SET LOCAL lock_timeout = '5s';

ALTER TABLE restaurants
  DROP COLUMN IF EXISTS approval_status,
  DROP COLUMN IF EXISTS catalog_version,
  DROP COLUMN IF EXISTS menu_note,
  DROP COLUMN IF EXISTS menu_source_url,
  DROP COLUMN IF EXISTS owner_uid,
  DROP COLUMN IF EXISTS phone,
  DROP COLUMN IF EXISTS photo_source_url,
  DROP COLUMN IF EXISTS review_count,
  DROP COLUMN IF EXISTS sample_menu_version,
  DROP COLUMN IF EXISTS verified_on;
