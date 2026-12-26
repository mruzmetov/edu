-- Sertifikatlar: kursning barcha testlarini topshirgan o'quvchiga beriladi, kod orqali ommaviy tekshiriladi.
-- Faqat qo'shiladigan o'zgarish: mavjud jadval va ma'lumotlarga tegmaydi.
-- Ism va kurs nomi berilgan paytdagi holatida saqlanadi (keyin kurs o'zgarsa yoki o'chirilsa ham sertifikat o'zgarmaydi).
CREATE TABLE certificates (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  code             TEXT    NOT NULL UNIQUE,          -- ZE-XXXXX-XXXXX (QR kod va tekshirish havolasida)
  user_id          INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  course_id        INTEGER REFERENCES courses (id) ON DELETE SET NULL,
  full_name        TEXT    NOT NULL,                 -- sertifikatga yozilgan ism (o'quvchi o'zi tasdiqlagan)
  course_title_uz  TEXT    NOT NULL,
  course_title_ru  TEXT,
  teacher_name     TEXT,
  labs_count       INTEGER NOT NULL,                 -- topshirilgan testlar soni
  avg_score        INTEGER,                          -- testlarning o'rtacha eng yaxshi natijasi, foiz
  issued_at        TEXT    NOT NULL DEFAULT (datetime('now')),
  revoked_at       TEXT                              -- bekor qilingan bo'lsa (tekshirishda "haqiqiy emas")
);
-- Bir o'quvchiga bir kurs uchun bitta sertifikat
CREATE UNIQUE INDEX idx_certificates_user_course ON certificates (user_id, course_id);
CREATE INDEX idx_certificates_user ON certificates (user_id, issued_at);
