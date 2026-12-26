-- 0014: simulyatsiya yakuni, darsni ochgan vaqt va qo'lda o'zgartirilgan ism belgisi.
-- Faqat qo'shimcha: mavjud ustun va jadvallar o'zgarmaydi.

-- Simulyatsiya bajarilgani eslab qolinadi (avval faqat XP berilar, sahifa yangilanganda bosqich bajarilmagandek ko'rinardi)
ALTER TABLE lab_progress ADD COLUMN sim_done_at TEXT;

-- O'quvchi darsni birinchi marta ochgan vaqt (ISO, UTC): video, slayd va simulyatsiya uchun XP
-- shu vaqtdan keyin eng kam ko'rish vaqti o'tgachgina beriladi
ALTER TABLE lab_progress ADD COLUMN opened_at TEXT;

-- Foydalanuvchi ismini profil sahifasida o'zi o'zgartirgan: keyingi kirishda Telegramdagi ism uni qayta yozmaydi
ALTER TABLE users ADD COLUMN name_edited INTEGER NOT NULL DEFAULT 0;
