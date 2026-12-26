-- Tekshiruv ro'yxati, 5-bosqich: chat va eslatmalar. Faqat yangi ustunlar, mavjud ma'lumot o'zgarmaydi.

-- B4. Operator javobi Telegram orqali ham yetkaziladi: foydalanuvchi chat oynasini yopgan bo'lsa.
-- user_seen_at: chat oynasi oxirgi marta ochiq turgan vaqt; user_notified_at: Telegram xabari yuborilgan vaqt
-- (bitta yo'qlik davrida faqat bitta xabar yuboriladi).
ALTER TABLE chat_threads ADD COLUMN user_seen_at TEXT;
ALTER TABLE chat_threads ADD COLUMN user_notified_at TEXT;

-- B6. Kirish so'ralgan paytdagi sayt tili: bot kirish kodini shu tilda yuboradi va u foydalanuvchiga saqlanadi.
ALTER TABLE login_requests ADD COLUMN locale TEXT;
