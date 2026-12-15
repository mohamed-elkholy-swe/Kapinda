ALTER TABLE restaurants ADD COLUMN additional_categories varchar(255)[] NOT NULL DEFAULT ARRAY[]::varchar(255)[];
