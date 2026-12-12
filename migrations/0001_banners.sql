-- Reklama bannerlari (admin paneldan boshqariladi)
CREATE TABLE banners (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  placement     TEXT    NOT NULL DEFAULT 'hero' CHECK (placement IN ('hero', 'login')),
  title_uz      TEXT    NOT NULL,
  title_ru      TEXT,
  subtitle_uz   TEXT,
  subtitle_ru   TEXT,
  cta_uz        TEXT,
  cta_ru        TEXT,
  link_url      TEXT,
  image_url     TEXT,
  badge_uz      TEXT,
  badge_ru      TEXT,
  sort_order    INTEGER NOT NULL DEFAULT 0,
  is_active     INTEGER NOT NULL DEFAULT 1,
  starts_at     TEXT,
  ends_at       TEXT,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_banners_active ON banners (placement, is_active, sort_order);

INSERT INTO banners (placement, badge_uz, title_uz, subtitle_uz, cta_uz, link_url, sort_order) VALUES
  ('hero', 'Attestatsiya', 'Oliy toifa o''qituvchi sertifikatini oling va 70% ustamaga ega bo''ling',
   'Attestatsiya fanlari bo''yicha video darslar, testlar va sinov imtihonlari', 'Batafsil', '/attestatsiya', 1),
  ('hero', 'Yangi yo''nalish', 'Kiberxavfsizlik sohasi mutaxassisi bo''lishni istaysizmi?',
   'Virtual laboratoriyalarda amaliy mashg''ulotlar bilan noldan boshlang', 'Kursni ko''rish', '/kurslar', 2),
  ('hero', 'Bepul', 'Python asoslari: birinchi dars har doim bepul',
   'Dasturlashni o''zbek tilida, o''z sur''atingizda o''rganing', 'Boshlash', '/kurslar', 3),
  ('login', 'Attestatsiya', 'Oliy toifa o''qituvchi sertifikatini oling va 70% ustamaga ega bo''ling',
   NULL, NULL, '/attestatsiya', 1),
  ('login', 'Yangi yo''nalish', 'Kiberxavfsizlik sohasi mutaxassisi bo''lishni istaysizmi?',
   NULL, NULL, '/kurslar', 2);
