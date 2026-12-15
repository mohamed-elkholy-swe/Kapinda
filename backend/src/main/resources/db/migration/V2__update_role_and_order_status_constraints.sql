SET LOCAL lock_timeout = '5s';

ALTER TABLE app_users
  DROP CONSTRAINT IF EXISTS app_users_role_check,
  ADD CONSTRAINT app_users_role_check CHECK (role IN ('CUSTOMER', 'ADMIN', 'SUB_ADMIN', 'DELIVERY', 'RESTAURANT')),
  DROP CONSTRAINT IF EXISTS app_users_status_check,
  ADD CONSTRAINT app_users_status_check CHECK (status IN ('ACTIVE', 'PENDING', 'REJECTED', 'REMOVED'));

ALTER TABLE orders
  DROP CONSTRAINT IF EXISTS orders_status_check,
  ADD CONSTRAINT orders_status_check CHECK (status IN ('PLACED', 'ACCEPTED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'));
