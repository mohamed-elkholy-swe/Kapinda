UPDATE home_settings
SET content = (content::jsonb || '{"announcementAr":"","announcementEn":"","announcementVisible":false}'::jsonb)::text
WHERE content::jsonb ->> 'announcementAr' = 'نستقبل الطلبات يومياً من ٤ مساءً حتى ٤ صباحاً بتوقيت القاهرة'
  AND content::jsonb ->> 'announcementEn' = 'We accept orders daily from 4 PM to 4 AM Cairo time';
