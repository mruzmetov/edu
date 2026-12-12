-- Kunlik faollik (seriya va kalendar issiqlik xaritasi uchun). Kun Toshkent vaqti bo'yicha (UTC+5).
CREATE TABLE user_activity (
  user_id  INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  day      TEXT    NOT NULL,               -- YYYY-MM-DD
  PRIMARY KEY (user_id, day)
);
CREATE INDEX idx_user_activity_day ON user_activity (day);

-- O'qituvchini kursga biriktirish allaqachon courses.teacher_id da bor
