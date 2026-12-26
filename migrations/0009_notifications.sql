-- Bildirishnomalar alohida jadvalsiz, mavjud ma'lumotdan yig'iladi (tadbirlar, muddatlar, yangi darslar, sertifikatlar).
-- Shu sababli faqat ikki ustun qo'shiladi; mavjud ma'lumotga tegilmaydi.
ALTER TABLE users ADD COLUMN notifications_seen_at TEXT;   -- foydalanuvchi ro'yxatni oxirgi ochgan vaqt (ISO, UTC)
ALTER TABLE courses ADD COLUMN published_at TEXT;          -- kurs oxirgi marta e'lon qilingan vaqt (ISO, UTC): o'qituvchiga "tasdiqlandi" xabari uchun
