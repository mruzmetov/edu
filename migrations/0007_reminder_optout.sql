-- Telegram eslatmalaridan voz kechish: botga /stop yozilsa 1, /resume yozilsa 0.
-- Faqat qo'shiladigan o'zgarish: mavjud ustun va ma'lumotlarga tegmaydi.
ALTER TABLE users ADD COLUMN reminders_off INTEGER NOT NULL DEFAULT 0;
