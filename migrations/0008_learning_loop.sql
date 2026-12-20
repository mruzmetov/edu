-- Jahon edtech trendlari asosidagi yaxshilanishlar:
-- 1) Xatolar ustida takrorlash (Leitner / spaced repetition, Duolingo, Anki, Quizlet uslubida)
-- 2) Tekshiriladigan sertifikatlar (Coursera, edX uslubida: ochiq havola + QR)

-- Test savollari bo'yicha takrorlash navbati. box: 1..5 (Leitner qutisi), due_day: Toshkent sanasi (YYYY-MM-DD)
CREATE TABLE review_items (
  user_id      INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  question_id  INTEGER NOT NULL REFERENCES lab_questions (id) ON DELETE CASCADE,
  lab_id       INTEGER NOT NULL REFERENCES labs (id) ON DELETE CASCADE,
  box          INTEGER NOT NULL DEFAULT 1,
  due_day      TEXT    NOT NULL,
  lapses       INTEGER NOT NULL DEFAULT 0,  -- necha marta xato qilingan
  updated_at   TEXT    NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, question_id)
);
CREATE INDEX idx_review_due ON review_items (user_id, due_day);

-- Kurs to'liq tugatilganda avtomatik beriladigan sertifikat. code: ochiq tekshirish havolasi uchun
CREATE TABLE certificates (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  code        TEXT    NOT NULL UNIQUE,
  user_id     INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  course_id   INTEGER NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
  issued_at   TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, course_id)
);
CREATE INDEX idx_certificates_issued ON certificates (issued_at);

