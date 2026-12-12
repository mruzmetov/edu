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

1. Asos: dizayn tizimi, bosh sahifa, rotatsion bannerlar (3,5 s), i18n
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
