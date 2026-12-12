-- Attestatsiya bo'limi: fanlar ro'yxati, har bir fanga laboratoriyalar (video, prezentatsiya, test) biriktiriladi.
CREATE TABLE attestation_subjects (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  slug            TEXT    NOT NULL UNIQUE,
  name_uz         TEXT    NOT NULL,
  name_ru         TEXT,
  description_uz  TEXT,
  description_ru  TEXT,
  category        TEXT    NOT NULL DEFAULT 'boshqa',
  icon            TEXT,                        -- emoji
  sort_order      INTEGER NOT NULL DEFAULT 0,
  is_active       INTEGER NOT NULL DEFAULT 1
);

ALTER TABLE labs ADD COLUMN subject_id INTEGER REFERENCES attestation_subjects (id) ON DELETE SET NULL;
CREATE INDEX idx_labs_subject ON labs (subject_id, sort_order);

INSERT INTO attestation_subjects (slug, name_uz, name_ru, category, icon, sort_order) VALUES
  ('boshlangich-talim',  'Boshlang''ich ta''lim',      'Начальное образование',     'Boshlang''ich va maktabgacha', '🧒', 1),
  ('maktabgacha-talim',  'Maktabgacha ta''lim',        'Дошкольное образование',    'Boshlang''ich va maktabgacha', '🧸', 2),
  ('jismoniy-madaniyat', 'Jismoniy madaniyat',         'Физическая культура',       'San''at va sport',             '🏃', 3),
  ('musiqa',             'Musiqa madaniyati',          'Музыкальная культура',      'San''at va sport',             '🎵', 4),
  ('tasviriy-sanat',     'Tasviriy san''at va chizmachilik', 'Изобразительное искусство и черчение', 'San''at va sport', '🎨', 5),
  ('matematika',         'Matematika',                 'Математика',                'Aniq fanlar',                  '📐', 6),
  ('fizika',             'Fizika',                     'Физика',                    'Aniq fanlar',                  '⚛️', 7),
  ('informatika',        'Informatika va AT',          'Информатика и ИТ',          'Aniq fanlar',                  '💻', 8),
  ('kimyo',              'Kimyo',                      'Химия',                     'Tabiiy fanlar',                '🧪', 9),
  ('biologiya',          'Biologiya',                  'Биология',                  'Tabiiy fanlar',                '🧬', 10),
  ('geografiya',         'Geografiya',                 'География',                 'Tabiiy fanlar',                '🌍', 11),
  ('tarix',              'Tarix',                      'История',                   'Ijtimoiy-gumanitar',           '🏛️', 12),
  ('ona-tili',           'Ona tili va adabiyot',       'Родной язык и литература',  'Tillar',                       '📚', 13),
  ('ingliz-tili',        'Ingliz tili',                'Английский язык',           'Tillar',                       '🇬🇧', 14),
  ('rus-tili',           'Rus tili',                   'Русский язык',              'Tillar',                       '🗣️', 15),
  ('texnologiya',        'Texnologiya',                'Технология',                'Ijtimoiy-gumanitar',           '🛠️', 16);
