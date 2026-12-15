-- Ensure every settings write can lock the singleton, including on a fresh database.
INSERT INTO home_settings (id, content)
SELECT 1, '{"announcementAr":"نستقبل الطلبات يومياً من ٤ مساءً حتى ٤ صباحاً بتوقيت القاهرة","announcementEn":"We accept orders daily from 4 PM to 4 AM Cairo time","offers":[],"groceriesComingSoon":true,"pharmacyComingSoon":true}'
WHERE NOT EXISTS (SELECT 1 FROM home_settings WHERE id = 1);
