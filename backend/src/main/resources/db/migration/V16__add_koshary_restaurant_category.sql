DO $$
DECLARE
  saved_id varchar(255);
BEGIN
  -- Reuse an existing category ID so restaurant assignments stay valid.
  SELECT id INTO saved_id
  FROM restaurant_categories
  WHERE id = 'koshary'
     OR name_ar_key IN ('كشرى', 'كشري')
     OR name_en_key IN ('koshary', 'koshary')
  ORDER BY (id = 'koshary') DESC, (name_ar_key = 'كشرى') DESC, id
  LIMIT 1;

  IF saved_id IS NULL THEN
    INSERT INTO restaurant_categories (id, name_ar, name_ar_key, name_en, name_en_key, icon_url)
    VALUES ('koshary', 'كشرى', 'كشرى', 'Koshary', 'koshary', '/images/koshary.png');
  ELSE
    UPDATE restaurant_categories
    SET name_ar = 'كشرى', name_ar_key = 'كشرى'
    WHERE id = saved_id AND NOT EXISTS (
      SELECT 1 FROM restaurant_categories WHERE id <> saved_id AND name_ar_key = 'كشرى'
    );

    UPDATE restaurant_categories
    SET name_en = 'Koshary', name_en_key = 'koshary'
    WHERE id = saved_id AND NOT EXISTS (
      SELECT 1 FROM restaurant_categories WHERE id <> saved_id AND name_en_key = 'koshary'
    );

    UPDATE restaurant_categories SET icon_url = '/images/koshary.png' WHERE id = saved_id;
  END IF;
END $$;
