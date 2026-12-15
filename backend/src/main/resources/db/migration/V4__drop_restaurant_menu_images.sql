SET LOCAL lock_timeout = '5s';

ALTER TABLE restaurants DROP COLUMN IF EXISTS menu_images;
