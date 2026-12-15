ALTER TABLE restaurant_categories ADD COLUMN icon_url varchar(2048);
ALTER TABLE restaurant_categories ADD COLUMN icon_index integer CHECK (icon_index BETWEEN 0 AND 11);
ALTER TABLE restaurant_categories ADD CONSTRAINT restaurant_categories_icon_index_key UNIQUE (icon_index);

-- The icon index selects an illustration in the existing four-column sprite.
DO $$
DECLARE
  preset record;
  saved_id varchar(255);
BEGIN
  FOR preset IN
    SELECT * FROM (VALUES
      ('burger',   'برجر',        'Burger',         0),
      ('chicken',  'فراخ مقلية',  'Fried Chicken',  1),
      ('pizza',    'بيتزا وفطير', 'Pizza & Feteer', 2),
      ('shawarma', 'شاورما',      'Shawarma',       3),
      ('grill',    'مشويات',      'Grills',         4),
      ('kebda',    'كبدة',        'Kebda',          5),
      ('falafel',  'فول وطعمية',  'Foul & Falafel', 6),
      ('pasta',    'باستا',       'Pasta',          7),
      ('crepe',    'كريب',        'Crepe',          8),
      ('sushi',    'سوشي',        'Sushi',          9),
      ('dessert',  'حلويات',      'Desserts',     10),
      ('drinks',   'مشروبات',    'Drinks',        11)
    ) AS catalog(id, name_ar, name_en, icon_index)
  LOOP
    SELECT category.id INTO saved_id
    FROM restaurant_categories category
    WHERE category.id = preset.id
       OR (category.icon_index IS NULL AND (
           category.name_ar_key IN (preset.name_ar, lower(preset.name_en))
           OR category.name_en_key IN (preset.name_ar, lower(preset.name_en))))
    ORDER BY (category.id = preset.id) DESC, (category.name_ar_key = preset.name_ar) DESC, category.id
    LIMIT 1;

    IF saved_id IS NULL THEN
      INSERT INTO restaurant_categories (id, name_ar, name_ar_key, name_en, name_en_key, icon_index)
      VALUES (preset.id, preset.name_ar, preset.name_ar, preset.name_en, lower(preset.name_en), preset.icon_index);
    ELSE
      -- Reuse existing IDs. Keep a label if its replacement is already used by another row.
      UPDATE restaurant_categories AS category
      SET name_ar = preset.name_ar, name_ar_key = preset.name_ar
      WHERE category.id = saved_id AND NOT EXISTS (
        SELECT 1 FROM restaurant_categories other
        WHERE other.id <> saved_id AND other.name_ar_key = preset.name_ar
      );
      UPDATE restaurant_categories AS category
      SET name_en = preset.name_en, name_en_key = lower(preset.name_en)
      WHERE category.id = saved_id AND NOT EXISTS (
        SELECT 1 FROM restaurant_categories other
        WHERE other.id <> saved_id AND other.name_en_key = lower(preset.name_en)
      );
      UPDATE restaurant_categories SET icon_index = preset.icon_index WHERE id = saved_id;
    END IF;
  END LOOP;
END $$;
