# Zinnuraxon Education

Platformani ishlab chiquvchi: Try Merge.

O'zbek tilidagi onlayn ta'lim platformasi. Rollar: mehmon, o'quvchi, o'qituvchi, admin.

## Texnologiyalar

| Qism | Texnologiya |
| --- | --- |
| Frontend | React 19, Vite, TypeScript, Tailwind CSS 4, i18next (uz, keyin ru) |
| API | Hono, Cloudflare Workers |
| Ma'lumotlar | Cloudflare D1 (SQLite), fayllar uchun R2 |
| Kirish | Telegram bot orqali bir martalik kod |
| Video | YouTube (Unlisted) IFrame Player API |

Bitta Worker ham SPA statik fayllarini, ham `/api/*` ni xizmat qiladi. Statik fayl so'rovlari bepul va Workers limitiga kirmaydi.
Batafsil: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Mahalliy ishga tushirish

```bash
npm install
npm run db:migrate:local      # D1 jadvallarini mahalliy yaratadi
npm run build                 # SPA ni dist/ ga yig'adi
npm run dev:worker            # http://localhost:8787 (API + SPA)
# yoki tez frontend ishlab chiqish uchun, alohida terminalda:
npm run dev                   # http://localhost:5173, /api -> 8787
```

Tekshiruvlar: `npm run typecheck`, `npm test`.

## Cloudflare'ga joylash (bepul tarif)

```bash
npx wrangler login
npx wrangler d1 create ixtidor-db           # chiqqan database_id ni wrangler.jsonc ga qo'ying
npm run db:migrate:remote
npx wrangler secret put TELEGRAM_BOT_TOKEN       # tokenni faqat shu yerda kiriting
npx wrangler secret put TELEGRAM_WEBHOOK_SECRET  # o'zingiz o'ylab topgan uzun tasodifiy satr
npm run deploy
# Botni saytga ulash (bir marta): brauzerda https://<sayt-manzili>/api/telegram/setup ni oching
# va formaga TELEGRAM_WEBHOOK_SECRET ni kiriting (kalit manzil qatoriga yozilmaydi)
```

### Telegram orqali kirish qanday ishlaydi

1. Saytda "Telegram orqali kirish" bosiladi, server tasodifiy so'rov ID yaratadi va `t.me/<bot>?start=<ID>` havolasini ochadi.
2. Foydalanuvchi botda Start bosadi. Webhook 6 xonali kod yaratadi (5 daqiqa, 5 urinish) va shu chatga yuboradi.
3. Kod saytga kiritiladi, HttpOnly sessiya cookie (30 kun) o'rnatiladi.

### Adminni tayinlash

1. Botga `/id` yozing: u Telegram ID raqamingizni aytadi.
2. Uni `wrangler.jsonc` dagi `ADMIN_TELEGRAM_IDS` ga yozing (bir nechta bo'lsa, vergul bilan) va qayta deploy qiling.
3. Saytga Telegram orqali kiring: siz admin bo'lasiz. Boshqa rollarni admin panelidan berish mumkin.

Avvalgi `/admin <maxfiy so'z>` buyrug'i xavfsizlik uchun olib tashlandi. `ADMIN_CLAIM_SECRET` o'rnatilgan bo'lsa, uni o'chiring:
`npx wrangler secret delete ADMIN_CLAIM_SECRET`.

### Bot buyruqlari va eslatmalar

- `/start`: saytdan kelgan havola bilan kirish kodini oladi; havolasiz bosilsa, qisqa yo'riqnoma.
- `/stop` va `/resume`: kalendar eslatmalarini o'chirish va qayta yoqish (kirish kodlari baribir keladi).
- `/id`: Telegram ID raqami. `/help`: buyruqlar ro'yxati.

Eslatmalar cron orqali har 10 daqiqada yuboriladi: vaqtli tadbirlar 3 soat oldin, butun kunlik tadbirlar va laboratoriya
muddatlari 24 soat oldin. Laboratoriya eslatmasi faqat kursga yozilgan va testni hali topshirmaganlarga boradi.
Xabar foydalanuvchi tanlagan tilda (uz/ru) bo'ladi. «Hamma uchun» tadbirlarni har kimga alohida emas, kanalga bitta
post qilib chiqarish uchun botni kanalga administrator qilib qo'shing va `wrangler.jsonc` da `TELEGRAM_CHANNEL_ID` ni yoqing.

> Bot tokeni, API kalitlari va boshqa maxfiy qiymatlar hech qachon repozitoriyga yozilmaydi.
> Mahalliy sinov uchun ular `.dev.vars` faylida saqlanadi (u `.gitignore` da).

## Laboratoriya qo'shish (admin)

Admin paneli: `/admin`. Laboratoriya 4 qismdan iborat bo'lishi mumkin:

1. **Video:** YouTube'dagi **Unlisted** video havolasi. Transkripsiya uchun YouTube Studio > Subtitrlar dan `.vtt` yoki `.srt` faylni yuklab, formaga tanlang. Video ostida o'qilayotgan qator jonli belgilanadi, qatorni bosish videoni shu joyga o'tkazadi.
2. **Prezentatsiya:** PDF havolasi yoki Google Slides havolasi (avtomatik `embed` ko'rinishiga o'tkaziladi).
3. **Test:** savollar va variantlar, to'g'ri javob belgilanadi. Baholash serverda, to'g'ri javoblar faqat test topshirilgach ko'rsatiladi.
4. **Simulyatsiya (ixtiyoriy):** brauzerda ishlaydigan simulyatsiya havolasi (masalan, PhET), sandbox iframe ichida.

XP: video 90% ko'rilganda +30, prezentatsiya +30, test ≥ o'tish bali +40, simulyatsiya +20. Har bir mukofot bir marta beriladi; daraja = har 500 XP.

## O'qituvchi studiyasi

O'qituvchi (`teacher` roli) kabinetdagi "Kurslarim" va "Laboratoriyalarim" bo'limlarida (`/oqituvchi/...`) o'z kurslarini o'zi yuritadi. API: `/api/teach/*`.

- **Kurs yaratish:** yangi kurs har doim qoralama bo'lib, o'qituvchining o'ziga biriktirilib saqlanadi.
- **Tasdiqlash:** kursni saytga chiqarish adminda qoladi (admin panel > Kurslar > "E'lon qilingan"). O'qituvchi bu belgini ham, kurs o'qituvchisini ham o'zgartira olmaydi.
- **Darslar:** o'qituvchi faqat o'z kurslariga dars qo'shadi va tahrirlaydi; talablar admin bilan bir xil (YouTube video, https havolalar, 100 tagacha savol). Attestatsiya faniga biriktira olmaydi.
- **Ko'rinish:** tasdiqlanmagan kursning darsi "e'lon qilingan" bo'lsa ham o'quvchiga ochilmaydi. O'qituvchi o'z darsini oldindan ko'ra oladi.
- **O'chirish:** o'qituvchi faqat tasdiqlanmagan va o'quvchisi yo'q kursni, hamda o'quvchilar natijasi yo'q darsni o'chiradi. Qolganini admin o'chiradi.
- Admin panel va uning imkoniyatlari o'zgarmagan.

## Sertifikatlar

- **Shart:** kursdagi e'lon qilingan, testi bor har bir laboratoriyaning testi topshirilgan bo'lsin (testi yo'q laboratoriya hisobga kirmaydi; kamida bitta testli laboratoriya kerak).
- **Olish:** o'quvchi kurs sahifasida ism-familiyasini tasdiqlab "Sertifikatni olish"ni bosadi. Ism keyin o'zgarmaydi; bir kursga bitta sertifikat.
- **Tekshirish:** har sertifikatning raqami bor (`ZE-XXXXX-XXXXX`). `/sertifikat/<raqam>` sahifasi kirishsiz ochiladi, QR kod shu sahifaga olib boradi.
- **Chop etish:** sertifikat sahifasidagi tugma A4 albom varaq chiqaradi (brauzerda "PDF sifatida saqlash").
- **Bekor qilish:** hozircha faqat bazada (`certificates.revoked_at`), admin panelda tugma yo'q.
- Ism va kurs nomi berilgan paytdagi holatida saqlanadi: kurs keyin o'zgarsa yoki o'chirilsa ham sertifikat o'zgarmaydi.

## Bildirishnomalar va bosh panel

Header'dagi qo'ng'iroqcha (rejim tugmasi yonida) kirgan foydalanuvchiga yangiliklarni ko'rsatadi. Alohida jadval yo'q: ro'yxat har so'rovda mavjud ma'lumotdan yig'iladi (`GET /api/notifications`), shuning uchun hech kim qo'lda xabar yozmaydi.

- **Hammaga:** yaqin 7 kundagi kalendar tadbirlari (kalendardagi ko'rish qoidasi bilan).
- **O'quvchiga:** yozilgan kursidagi topshirilmagan darsning yaqin muddati, yozilgandan keyin qo'shilgan yangi dars (14 kun), berilgan sertifikat (30 kun).
- **O'qituvchiga:** kursi tasdiqlangani (`courses.published_at`), kurslariga shu haftada yozilganlar soni.
- **Adminga:** tasdiq kutayotgan kurslar soni (o'qituvchisi va kamida bitta darsi bor qoralamalar).

Ro'yxat ochilganda `POST /api/notifications/seen` `users.notifications_seen_at` ni yangilaydi; undan keyin paydo bo'lganlar o'qilmagan hisoblanadi. Ko'pi bilan 20 ta yozuv qaytadi.

Bosh panel (`/panel`) rolga qarab farq qiladi: o'quv bloklari (XP, seriya, nishonlar, kurslarim, sertifikatlar) o'quvchiga doim, admin va o'qituvchiga esa faqat o'zi ham kursga yozilgan yoki ball to'plagan bo'lsa ko'rinadi. Admin platforma statistikasi va tasdiq kutayotgan kurslarni, o'qituvchi o'zi o'qitayotgan kurslarni ko'radi.

## Kalendar

`/kalendar` (mehmondan tashqari barcha rollar). Oy, hafta va ro'yxat ko'rinishlari, tanlangan kun paneli, `.ics` eksport.

| Rol | Ko'radi | Issiqlik xaritasi |
| --- | --- | --- |
| O'quvchi | umumiy va o'z kurslari tadbirlari, laboratoriya muddatlari (bajarilgani ✓) | kunlik XP |
| O'qituvchi | o'z kurslari tadbirlari, qaysi kuni kim qaysi kursga qo'shilgani; o'z kursi uchun jonli dars/konsultatsiya yaratadi | kursga yozilganlar |
| Admin | barcha tadbirlar; kunlik ro'yxatdan o'tish, faol foydalanuvchi, yozilish, topshirilgan lab | tanlanadigan ko'rsatkich |

Telegram eslatmalari: soatlik Cron (`5 * * * *`) vaqtli tadbirlardan 3 soat, butun kunlik tadbirlardan 24 soat oldin xabar yuboradi.
Bepul tarifda bitta ishga tushishda 50 ta tashqi so'rov mumkinligi sababli har soatda 40 tagacha xabar yuboriladi (Workers Paid da oshirish mumkin).
