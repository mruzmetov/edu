-- 0011: to'lovlar jurnali, bepul tanishuv darsi belgisi va test urinishlari orasidagi kutish.
-- Faqat qo'shimcha: mavjud ustun va jadvallar o'zgarmaydi.

-- Pullik kursning bepul tanishuv darsi endi tartib raqami bilan emas, alohida belgi bilan aniqlanadi:
-- o'qituvchi tartibni o'zgartirib pullik darsni bepul qilib qo'ya olmaydi.
ALTER TABLE labs ADD COLUMN is_free_preview INTEGER NOT NULL DEFAULT 0;

-- Hozirgacha amal qilgan qoida saqlanadi: har kursning birinchi darsi (e'lon qilingani afzal) tanishuv darsi bo'ladi.
UPDATE labs SET is_free_preview = 1
WHERE course_id IS NOT NULL
  AND id = (SELECT l2.id FROM labs l2 WHERE l2.course_id = labs.course_id ORDER BY l2.is_published DESC, l2.sort_order, l2.id LIMIT 1);

-- Kursga kirish ochilgani va yopilgani: kim, qaysi kurs, qancha, qanday usulda, kim ochgan.
-- Kirishning o'zi avvalgidek enrollments jadvalida; bu jadval hisobot va nizolar uchun jurnal.
CREATE TABLE course_payments (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id       INTEGER NOT NULL REFERENCES users (id),
  course_id     INTEGER REFERENCES courses (id) ON DELETE SET NULL,
  course_title  TEXT    NOT NULL,                       -- kurs keyin o'chsa ham yozuv tushunarli qolsin
  amount        INTEGER NOT NULL DEFAULT 0,             -- so'mda
  method        TEXT    NOT NULL DEFAULT 'other',       -- cash | card | click | payme | other
  note          TEXT,
  granted_by    INTEGER REFERENCES users (id) ON DELETE SET NULL,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  revoked_at    TEXT,
  revoked_by    INTEGER REFERENCES users (id) ON DELETE SET NULL,
  revoke_note   TEXT
);
CREATE INDEX idx_course_payments_user ON course_payments (user_id, created_at);
CREATE INDEX idx_course_payments_course ON course_payments (course_id, created_at);

-- Test: ketma-ket muvaffaqiyatsiz urinishlar soni va oxirgisining vaqti (keyingi urinishgacha kutish shundan hisoblanadi)
ALTER TABLE lab_progress ADD COLUMN test_fail_streak INTEGER NOT NULL DEFAULT 0;
ALTER TABLE lab_progress ADD COLUMN test_failed_at TEXT;
