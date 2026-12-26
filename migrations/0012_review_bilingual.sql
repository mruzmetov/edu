-- Kurs va darslarni tekshiruvdan o'tkazish, ikki tilli e'lon va test variantlari, sertifikatni bekor qilish izohi.
-- Faqat qo'shiladigan o'zgarish: mavjud jadval va ma'lumotlar saqlanadi.

-- 1) Kurs holati: draft (qoralama) -> review (tekshiruvda) -> returned (izoh bilan qaytarilgan) yoki approved (e'lon qilingan).
--    Saytda ko'rinishini avvalgidek is_published belgilaydi; bu ustunlar o'qituvchi va admin orasidagi jarayonni yuritadi.
ALTER TABLE courses ADD COLUMN review_status TEXT NOT NULL DEFAULT 'draft';
ALTER TABLE courses ADD COLUMN review_note TEXT;      -- admin izohi (qaytarilganda)
ALTER TABLE courses ADD COLUMN review_at TEXT;        -- holat oxirgi o'zgargan vaqt (ISO, UTC)

UPDATE courses SET review_status = 'approved' WHERE is_published = 1;
-- Avvalgi qoida: o'qituvchisi va kamida bitta darsi bor qoralama tasdiq kutayotgan hisoblanardi
UPDATE courses SET review_status = 'review', review_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE is_published = 0 AND teacher_id IS NOT NULL AND EXISTS (SELECT 1 FROM labs l WHERE l.course_id = courses.id);

-- 2) Dars: e'lon qilingan kursga o'qituvchi qo'shgan dars ham admin tasdig'idan o'tadi
ALTER TABLE labs ADD COLUMN review_status TEXT;       -- NULL | 'review' | 'returned'
ALTER TABLE labs ADD COLUMN review_note TEXT;
ALTER TABLE labs ADD COLUMN review_at TEXT;
ALTER TABLE labs ADD COLUMN approved_at TEXT;         -- admin tasdiqlagan yoki kursi bilan birga e'lon qilingan vaqt

UPDATE labs SET approved_at = updated_at
WHERE is_published = 1 AND (course_id IS NULL OR course_id IN (SELECT id FROM courses WHERE is_published = 1));

CREATE INDEX idx_labs_review ON labs (review_status);
CREATE INDEX idx_courses_review ON courses (review_status);

-- 3) E'lon ikki tilda: ruscha matn bo'lmasa o'zbekchasi ko'rsatiladi
ALTER TABLE announcements ADD COLUMN title_ru TEXT;
ALTER TABLE announcements ADD COLUMN body_ru TEXT;

-- 4) Test variantlarining ruscha matni: options_json bilan bir xil tartibda va uzunlikda
ALTER TABLE lab_questions ADD COLUMN options_ru_json TEXT;

-- 5) Sertifikat nima uchun bekor qilingani
ALTER TABLE certificates ADD COLUMN revoke_note TEXT;
