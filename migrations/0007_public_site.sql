-- Ommaviy sayt: kurs tavsifi (narx, natijalar), blog va arizalar (lead).

ALTER TABLE courses ADD COLUMN price INTEGER NOT NULL DEFAULT 0;          -- so'mda; 0 = bepul
ALTER TABLE courses ADD COLUMN level TEXT;                                -- beginner | intermediate | advanced
ALTER TABLE courses ADD COLUMN duration_text TEXT;                        -- masalan "8 hafta"
ALTER TABLE courses ADD COLUMN outcomes_uz TEXT;                          -- har qatorda bitta natija
ALTER TABLE courses ADD COLUMN outcomes_ru TEXT;

CREATE TABLE blog_posts (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  slug          TEXT    NOT NULL UNIQUE,
  title_uz      TEXT    NOT NULL,
  title_ru      TEXT,
  excerpt_uz    TEXT,
  excerpt_ru    TEXT,
  body_uz       TEXT,
  body_ru       TEXT,
  cover_url     TEXT,
  tag           TEXT    NOT NULL DEFAULT 'yangilik',                    -- yangilik | yangilanish | maqola
  is_published  INTEGER NOT NULL DEFAULT 0,
  published_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_blog_published ON blog_posts (is_published, published_at DESC);

CREATE TABLE leads (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  kind        TEXT    NOT NULL CHECK (kind IN ('course', 'contact')),
  course_id   INTEGER REFERENCES courses (id) ON DELETE SET NULL,
  user_id     INTEGER REFERENCES users (id) ON DELETE SET NULL,
  name        TEXT    NOT NULL,
  phone       TEXT    NOT NULL,
  message     TEXT,
  status      TEXT    NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'closed')),
  ip_hash     TEXT,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_leads_status ON leads (status, created_at DESC);
CREATE INDEX idx_leads_ip ON leads (ip_hash, created_at);

INSERT INTO blog_posts (slug, title_uz, title_ru, excerpt_uz, excerpt_ru, body_uz, body_ru, tag, is_published) VALUES
('ixtidor-akademiyasi-ishga-tushdi',
 'Ixtidor Akademiyasi ishga tushdi',
 'Ixtidor Akademiyasi запущена',
 'Virtual laboratoriyalar, attestatsiyaga tayyorgarlik va Telegram orqali kirish bilan yangi ta''lim platformasi.',
 'Новая образовательная платформа с виртуальными лабораториями, подготовкой к аттестации и входом через Telegram.',
 'Ixtidor Akademiyasi o''qituvchilar va o''quvchilar uchun yangi onlayn platforma.

Platformada video darslar, jonli transkripsiya, prezentatsiya va testlardan iborat virtual laboratoriyalar bor. Har bir bosqich uchun ball va nishonlar beriladi.

Attestatsiya bo''limida pedagoglar o''z fanlari bo''yicha tayyorgarlik materiallarini topadi.

Kirish uchun parol kerak emas: Telegram botimiz bir martalik kod yuboradi.',
 'Ixtidor Akademiyasi — новая онлайн-платформа для учителей и учеников.

На платформе есть виртуальные лаборатории: видео с живой транскрипцией, презентации и тесты. За каждый этап начисляются баллы и значки.

В разделе аттестации педагоги найдут материалы для подготовки по своим предметам.

Пароль не нужен: наш Telegram-бот присылает одноразовый код.',
 'yangilik', 1),
('yorug-rejim-va-yangi-dizayn',
 'Yangi dizayn: yorug'' rejim va qulay navigatsiya',
 'Новый дизайн: светлая тема и удобная навигация',
 'Sayt yorug'' rejimga o''tdi, kabinetlarda sidebar paydo bo''ldi, kurs sahifalari yangilandi.',
 'Сайт перешёл на светлую тему, в кабинетах появилось боковое меню, страницы курсов обновлены.',
 'Platformaning ko''rinishi yangilandi.

Sayt endi yorug'' rejimda ochiladi va yangi ranglar palitrasidan foydalanadi. Kabinet va admin sahifalarida chap tomonda sidebar paydo bo''ldi.

Kurs sahifalarida endi kurs tavsifi, kursni tugatgach nimalarga erishishingiz va narxi ko''rsatiladi. Pullik kurslar uchun ariza qoldirish mumkin.',
 'Внешний вид платформы обновлён.

Сайт теперь открывается в светлой теме с новой палитрой. В кабинетах и админке появилось боковое меню.

На страницах курсов теперь показаны описание, результаты обучения и цена. Для платных курсов можно оставить заявку.',
 'yangilanish', 1);
