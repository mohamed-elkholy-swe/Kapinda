-- Historical status notifications were recorded in the delivery transaction.
UPDATE orders AS delivered
SET delivered_at = history.first_delivery_at
FROM (
  SELECT notification.order_id, MIN(notification.created_at) AS first_delivery_at
  FROM notifications AS notification
  JOIN orders AS existing ON existing.id = notification.order_id
  WHERE notification.status = 'DELIVERED'
    AND existing.status = 'DELIVERED'
    AND existing.delivered_at IS NULL
    AND notification.created_at >= existing.created_at
  GROUP BY notification.order_id
) AS history
WHERE delivered.id = history.order_id;
