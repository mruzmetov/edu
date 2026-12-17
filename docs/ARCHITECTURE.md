# Arxitektura

## Cloudflare bepul tarif cheklovlari va qarorlar

| Resurs | Bepul limit (taxminan) | Qaror |
| --- | --- | --- |
| Workers | 100 000 so'rov/kun, 10 ms CPU | Statik fayllar assets orqali (limitga kirmaydi), API javoblari keshlanadi |
| D1 | 5 GB, 5 mln o'qish / 100 000 yozish kuniga | Asosiy ma'lumotlar, sessiyalar va kirish kodlari shu yerda |
| KV | 1 000 yozish/kun | Ishlatilmaydi (sessiyalar uchun juda kam) |
| R2 | 10 GB | Prezentatsiyalar (PDF), rasmlar |
| Cron Triggers | bor | Telegram eslatmalari, kunlik statistika agregatsiyasi |

Workers Paid ga o'tilganda kod o'zgarmaydi, faqat limitlar oshadi.

## Bosqichlar

1. Asos: dizayn tizimi, bosh sahifa, rotatsion bannerlar (4 s), i18n
2. Telegram orqali kirish (deep link, 6 xonali kod, 5 daqiqa, urinishlar cheklangan), rollar
3. Kurslar va laboratoriyalar: video + jonli belgilanadigan transkripsiya (VTT/SRT), PDF prezentatsiya, testlar; admin paneli
4. Ball va yutuqlar (ball jurnali jadvali, qoidaga asoslangan yutuqlar), rollar bo'yicha dashboard
5. Kalendar (mehmondan tashqari barcha rollar)
6. Attestatsiya bo'limi: fanlar katalogi (Boshlang'ich ta'lim, Jismoniy madaniyat va boshqalar)

## Kalendar: rollar bo'yicha imkoniyatlar

Ta'lim platformalarida (Moodle, Canvas, Google Classroom) kalendar asosan uchta vazifani bajaradi: muddatlarni ko'rsatish,
jadvalni rejalashtirish va faollikni kuzatish. Shu asosda:

- **O'quvchi:** dars/test/topshiriq muddatlari, jonli darslar, faollik issiqlik xaritasi va streak, Telegram eslatmalari
- **O'qituvchi:** kunlar bo'yicha kurslarga yozilganlar (kim, qaysi kurs), jonli dars jadvali, topshiriq muddatlari, tekshirilishi kerak ishlar
- **Admin:** kunlik/oylik statistika (ro'yxatdan o'tish, faol foydalanuvchi, tugatilgan kurs, berilgan sertifikat), e'lonlar va platforma tadbirlari
- Umumiy: oy/hafta/kun/ro'yxat ko'rinishlari, filtrlar, `.ics` eksport (Google Calendar), Toshkent vaqt zonasi (UTC+5)

## YouTube

Videolar **Unlisted** bo'lishi kerak: Private videolarni boshqa saytga joylab bo'lmaydi.
Transkripsiya belgilanishi IFrame Player API `getCurrentTime()` orqali amalga oshiriladi.

## O'quv sikli: jahon edtech trendlari asosidagi yaxshilanishlar (2026-dekabr)

Coursera, Khan Academy (Khanmigo), Duolingo, Moodle/Canvas va 2026-yilgi edtech sharhlari tahlil qilindi.
Asosiy trendlar: faol eslab qolish va oraliqli takrorlash, kunlik maqsad va seriya, haftalik ligalar,
tekshiriladigan raqamli sertifikatlar, "davom ettirish" orqali shaxsiylashtirilgan yo'l, yumshoq eslatmalar, AI tutor.
Bepul tarifda va tashqi API kalitisiz amalga oshiriladiganlari qo'shildi:

| Imkoniyat | Ilhom manbai | Qanday ishlaydi |
| --- | --- | --- |
| Takrorlash (`/takrorlash`, `/api/review`) | Duolingo, Anki, Quizlet | Testdagi xato savollar `review_items` ga tushadi. Leitner qutilari: 1, 3, 7, 14, 30 kun. Xato → 1-quti; 5-qutidan keyin to'g'ri → o'zlashtirilgan. Faqat testi topshirilgan lab savollari ko'rsatiladi (javobni ko'chirib bo'lmasligi uchun). Kuniga bir marta +20 XP |
| Haftalik reyting (`/reyting`, `/api/leaderboard`) | Duolingo ligalari | Dushanbadan (Toshkent vaqti) boshlab yig'ilgan XP bo'yicha top-20 va o'z o'rningiz. Ism: "Ali V." (familiya bosh harfi) |
| Sertifikat (`/sertifikat/:code`, `/api/certificates`) | Coursera, edX, Open Badges | Kursdagi barcha lab testlari topshirilganda avtomatik beriladi (+100 XP). Kod `TMA-XXXX-XXXX`, ochiq tekshirish sahifasi, QR, chop etish/PDF |
| Kunlik maqsad va "Davom ettirish" | Duolingo, Khan Academy, Coursera | Panelda: bugungi XP / 50 XP, keyingi tugatilmagan laboratoriya, takrorlash kutayotgan savollar soni |
| Takrorlash eslatmasi | Duolingo push | Soatlik cron: Toshkent 19:00 dan keyin, bugun kirmagan va takrorlashi bor foydalanuvchiga Telegramda bitta xabar |

Keyingi bosqich uchun tavsiyalar: kurs materiallariga asoslangan AI yordamchi (Khanmigo/Coursera Coach uslubida, Socratic savollar,
Workers AI yoki Claude API, kalit kerak), o'qituvchi uchun "qiyin savollar" analitikasi (`review_items.lapses` dan), kogorta guruhlari.
