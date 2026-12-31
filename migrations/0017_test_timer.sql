-- 0017: test vaqtini serverda nazorat qilish. O'quvchi testni boshlagan vaqt (ISO, UTC); natija yuborilganda bo'shatiladi.
-- Faqat qo'shimcha: mavjud ustun va jadvallar o'zgarmaydi.
ALTER TABLE lab_progress ADD COLUMN test_started_at TEXT;
