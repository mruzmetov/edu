-- Sohalar (navbar "Sohalar" menyusi): soha -> bo'lim -> kurslar
CREATE TABLE fields (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  slug            TEXT    NOT NULL UNIQUE,
  name_uz         TEXT    NOT NULL,
  name_ru         TEXT,
  description_uz  TEXT,
  description_ru  TEXT,
  icon            TEXT,
  sort_order      INTEGER NOT NULL DEFAULT 0,
  is_active       INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE field_sections (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  field_id        INTEGER NOT NULL REFERENCES fields (id) ON DELETE CASCADE,
  slug            TEXT    NOT NULL,
  name_uz         TEXT    NOT NULL,
  name_ru         TEXT,
  description_uz  TEXT,
  description_ru  TEXT,
  icon            TEXT,
  sort_order      INTEGER NOT NULL DEFAULT 0,
  is_active       INTEGER NOT NULL DEFAULT 1,
  UNIQUE (field_id, slug)
);
CREATE INDEX idx_field_sections_field ON field_sections (field_id, sort_order);

ALTER TABLE courses ADD COLUMN section_id INTEGER REFERENCES field_sections (id) ON DELETE SET NULL;
CREATE INDEX idx_courses_section ON courses (section_id);

INSERT INTO fields (slug, name_uz, name_ru, description_uz, description_ru, icon, sort_order) VALUES
  ('talim', 'Ta''lim', 'Образование', 'Maktab fanlari va pedagoglar attestatsiyasiga tayyorgarlik', 'Школьные предметы и подготовка педагогов к аттестации', 'graduation', 1),
  ('it', 'IT', 'IT', 'Dasturlash, kiberxavfsizlik, robototexnika va sun''iy intellekt', 'Программирование, кибербезопасность, робототехника и ИИ', 'monitor', 2),
  ('zamonaviy-kasblar', 'Zamonaviy kasblar', 'Современные профессии', 'Dizayn, raqamli marketing va boshqa talabgir kasblar', 'Дизайн, digital-маркетинг и другие востребованные профессии', 'briefcase', 3);

-- Ta'lim bo'limlari: attestatsiya fanlari bilan bir xil (slug ham bir xil)
INSERT INTO field_sections (field_id, slug, name_uz, name_ru, sort_order)
SELECT (SELECT id FROM fields WHERE slug = 'talim'), slug, name_uz, name_ru, sort_order FROM attestation_subjects ORDER BY sort_order;

INSERT INTO field_sections (field_id, slug, name_uz, name_ru, description_uz, icon, sort_order) VALUES
  ((SELECT id FROM fields WHERE slug = 'it'), 'dasturiy-injiniring', 'Dasturiy injiniring', 'Программная инженерия', 'Python, veb va mobil dasturlash', 'code', 1),
  ((SELECT id FROM fields WHERE slug = 'it'), 'kiberxavfsizlik', 'Kiberxavfsizlik injiniringi', 'Инженерия кибербезопасности', 'Tarmoq xavfsizligi va himoya', 'shield', 2),
  ((SELECT id FROM fields WHERE slug = 'it'), 'robototexnika', 'Robototexnika', 'Робототехника', 'Arduino, sensorlar va avtomatika', 'bot', 3),
  ((SELECT id FROM fields WHERE slug = 'it'), 'suniy-intellekt', 'Sun''iy intellekt', 'Искусственный интеллект', 'Ma''lumotlar tahlili va AI asoslari', 'brain', 4),
  ((SELECT id FROM fields WHERE slug = 'it'), 'kompyuter-savodxonligi', 'Kompyuter savodxonligi', 'Компьютерная грамотность', 'Office dasturlari va internet', 'laptop', 5),
  ((SELECT id FROM fields WHERE slug = 'zamonaviy-kasblar'), 'grafik-dizayn', 'Grafik va UI/UX dizayn', 'Графический и UI/UX дизайн', 'Figma, brending va interfeyslar', 'palette', 1),
  ((SELECT id FROM fields WHERE slug = 'zamonaviy-kasblar'), 'raqamli-marketing', 'SMM va raqamli marketing', 'SMM и digital-маркетинг', 'Ijtimoiy tarmoqlar va reklama', 'megaphone', 2),
  ((SELECT id FROM fields WHERE slug = 'zamonaviy-kasblar'), 'mobilografiya', 'Mobilografiya', 'Мобилография', 'Telefonda video va foto', 'camera', 3),
  ((SELECT id FROM fields WHERE slug = 'zamonaviy-kasblar'), 'tadbirkorlik', 'Tadbirkorlik', 'Предпринимательство', 'Biznes boshlash va boshqarish', 'briefcase', 4);

-- Mavjud kurslarni eski yo'nalish (category) bo'yicha bo'limlarga bog'lash
UPDATE courses SET section_id = (SELECT s.id FROM field_sections s JOIN fields f ON f.id = s.field_id WHERE f.slug = 'it' AND s.slug = 'dasturiy-injiniring') WHERE category = 'dasturlash';
UPDATE courses SET section_id = (SELECT s.id FROM field_sections s JOIN fields f ON f.id = s.field_id WHERE f.slug = 'it' AND s.slug = 'kiberxavfsizlik') WHERE category = 'kiberxavfsizlik';
UPDATE courses SET section_id = (SELECT s.id FROM field_sections s JOIN fields f ON f.id = s.field_id WHERE f.slug = 'it' AND s.slug = 'kompyuter-savodxonligi') WHERE category = 'it';
UPDATE courses SET section_id = (SELECT s.id FROM field_sections s JOIN fields f ON f.id = s.field_id WHERE f.slug = 'talim' AND s.slug = 'matematika') WHERE category = 'matematika';
UPDATE courses SET section_id = (SELECT s.id FROM field_sections s JOIN fields f ON f.id = s.field_id WHERE f.slug = 'talim' AND s.slug = 'ingliz-tili') WHERE category = 'tillar';
UPDATE courses SET section_id = (SELECT s.id FROM field_sections s JOIN fields f ON f.id = s.field_id WHERE f.slug = 'zamonaviy-kasblar' AND s.slug = 'grafik-dizayn') WHERE category = 'dizayn';
