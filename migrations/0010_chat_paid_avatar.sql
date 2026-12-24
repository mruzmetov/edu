-- Telegram profil rasmi, pullik kurslar, e'lonlar va chat (AI yordamchi + operator).
-- Faqat yangi ustun va jadvallar: mavjud ma'lumotga tegilmaydi.

-- 1) Telegram profil rasmi: rasm kirishda bot orqali olinadi va shu yerda saqlanadi (Telegram havolasida bot tokeni bo'lgani uchun to'g'ridan-to'g'ri ko'rsatib bo'lmaydi)
ALTER TABLE users ADD COLUMN photo_v TEXT;            -- joriy rasm belgisi (Telegram file_unique_id); NULL = rasm yo'q
ALTER TABLE users ADD COLUMN photo_checked_at TEXT;   -- oxirgi tekshirilgan vaqt (ISO, UTC)
CREATE TABLE user_photos (
  user_id   INTEGER PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  mime      TEXT NOT NULL,
  data_b64  TEXT NOT NULL                             -- kichik (160 px) rasm, base64
);

-- 2) Pullik kurs: narx so'mda; NULL yoki 0 = bepul
ALTER TABLE courses ADD COLUMN price INTEGER;

-- 3) Admin e'lonlari: qo'ng'iroqchada chiqadi
CREATE TABLE announcements (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT NOT NULL,
  body        TEXT,
  audience    TEXT NOT NULL DEFAULT 'all' CHECK (audience IN ('all', 'students', 'teachers')),
  created_by  INTEGER REFERENCES users (id) ON DELETE SET NULL,
  created_at  TEXT NOT NULL                           -- ISO, UTC
);
CREATE INDEX idx_announcements_created ON announcements (created_at);

-- 4) Chat: har foydalanuvchiga bitta suhbat. mode = 'ai' (yordamchi javob beradi) yoki 'operator' (admin javob beradi)
CREATE TABLE chat_threads (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id       INTEGER NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
  mode          TEXT NOT NULL DEFAULT 'ai' CHECK (mode IN ('ai', 'operator')),
  course_id     INTEGER REFERENCES courses (id) ON DELETE SET NULL,   -- sotib olmoqchi bo'lgan kursi
  unread_admin  INTEGER NOT NULL DEFAULT 0,           -- operator o'qimagan xabarlar
  unread_user   INTEGER NOT NULL DEFAULT 0,           -- foydalanuvchi o'qimagan operator xabarlari
  typing_at     TEXT,                                 -- operator oxirgi marta yozayotgan vaqt
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);
CREATE INDEX idx_chat_threads_updated ON chat_threads (updated_at);

CREATE TABLE chat_messages (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  thread_id   INTEGER NOT NULL REFERENCES chat_threads (id) ON DELETE CASCADE,
  sender      TEXT NOT NULL CHECK (sender IN ('user', 'ai', 'operator', 'system')),
  body        TEXT NOT NULL,
  created_at  TEXT NOT NULL
);
CREATE INDEX idx_chat_messages_thread ON chat_messages (thread_id, id);

-- Adminga Telegramda yuborilgan xabar -> suhbat: admin shu xabarga "reply" qilsa, javob saytdagi chatga tushadi
CREATE TABLE chat_tg_links (
  tg_chat_id     INTEGER NOT NULL,
  tg_message_id  INTEGER NOT NULL,
  thread_id      INTEGER NOT NULL REFERENCES chat_threads (id) ON DELETE CASCADE,
  created_at     TEXT NOT NULL,
  PRIMARY KEY (tg_chat_id, tg_message_id)
);

-- Kirmagan mehmonlar uchun AI chat limiti (kuniga, IP bo'yicha; IP ning o'zi saqlanmaydi)
CREATE TABLE chat_guest_usage (
  ip_hash  TEXT NOT NULL,
  day      TEXT NOT NULL,
  count    INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (ip_hash, day)
);

-- Kichik sozlamalar (operator holati va h.k.)
CREATE TABLE app_settings (
  key         TEXT PRIMARY KEY,
  value       TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);
