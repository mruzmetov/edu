-- Foydalanuvchilar, Telegram orqali kirish so'rovlari va sessiyalar.
-- Sessiyalar KV o'rniga D1 da: KV bepul tarifda kuniga faqat 1 000 yozishga ruxsat beradi.
CREATE TABLE users (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  telegram_id    INTEGER NOT NULL UNIQUE,
  first_name     TEXT    NOT NULL,
  last_name      TEXT,
  username       TEXT,
  phone          TEXT,
  role           TEXT    NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'teacher', 'admin')),
  locale         TEXT    NOT NULL DEFAULT 'uz' CHECK (locale IN ('uz', 'ru')),
  is_blocked     INTEGER NOT NULL DEFAULT 0,
  created_at     TEXT    NOT NULL DEFAULT (datetime('now')),
  last_login_at  TEXT
);
CREATE INDEX idx_users_role ON users (role);
CREATE INDEX idx_users_created ON users (created_at);

CREATE TABLE login_requests (
  id            TEXT    PRIMARY KEY,           -- Telegram deep link parametri (tasodifiy, 32 belgi)
  ip_hash       TEXT    NOT NULL,
  telegram_id   INTEGER,
  code_hash     TEXT,
  attempts      INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  expires_at    TEXT    NOT NULL,
  code_sent_at  TEXT,
  consumed_at   TEXT
);
CREATE INDEX idx_login_requests_ip ON login_requests (ip_hash, created_at);

CREATE TABLE sessions (
  token_hash    TEXT    PRIMARY KEY,           -- cookie dagi tokenning SHA-256 xeshi
  user_id       INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  expires_at    TEXT    NOT NULL,
  user_agent    TEXT
);
CREATE INDEX idx_sessions_user ON sessions (user_id);
