-- 0015: darsning beshinchi qismi, "mashq" (yangi alifbo va klaviatura mashqlari).
-- Faqat qo'shimcha: mavjud ustun va jadvallar o'zgarmaydi, mashqi yo'q darslar avvalgidek ishlaydi.

-- Mashq mazmuni (shared/practice.ts: Practice). NULL = darsda mashq yo'q
ALTER TABLE labs ADD COLUMN practice_json TEXT;

-- Mashq bajarilgan (o'tish balidan o'tgan) vaqt, eng yaxshi aniqlik (foiz) va urinishlar soni
ALTER TABLE lab_progress ADD COLUMN practice_done_at TEXT;
ALTER TABLE lab_progress ADD COLUMN practice_best INTEGER;
ALTER TABLE lab_progress ADD COLUMN practice_attempts INTEGER NOT NULL DEFAULT 0;

-- Har bir tugatilgan mashq: mashq oxirida bitta yozuv (har bosishda emas: bepul tarifda kuniga 100 000 yozish).
-- Zaif harflar shu yozuvlardan hisoblanadi. lab_id NULL = zaif harflar mashqi (yoki darsi keyin o'chirilgan).
CREATE TABLE practice_results (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  lab_id       INTEGER REFERENCES labs (id) ON DELETE SET NULL,
  accuracy     INTEGER NOT NULL,                       -- haqiqiy aniqlik: birinchi bosishdan to'g'ri (foiz)
  wpm          INTEGER,                                -- so'z/daqiqa; yozish bosqichi bo'lmasa NULL
  seconds      INTEGER NOT NULL,
  letters_json TEXT    NOT NULL,                       -- {"ş":[to'g'ri, jami], ...}
  created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_practice_results_user ON practice_results (user_id, id);
CREATE INDEX idx_practice_results_lab ON practice_results (lab_id);
