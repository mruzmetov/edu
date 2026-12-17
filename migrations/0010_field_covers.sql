-- Soha sahifasi sarlavhasi uchun fon rasmi (web/public/fields yoki https havola)
ALTER TABLE fields ADD COLUMN cover_url TEXT;
UPDATE fields SET cover_url = '/fields/' || slug || '.jpg' WHERE slug IN ('talim', 'it', 'zamonaviy-kasblar');
