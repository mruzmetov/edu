-- Xatolar ustida takrorlash (Leitner / spaced repetition, Duolingo, Anki, Quizlet uslubida).
-- Faqat qo'shiladigan o'zgarish: mavjud jadval va ma'lumotlarga tegmaydi.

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
