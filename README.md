# Zinnuraxon Education

Platformani ishlab chiquvchi: Try Merge.

O'zbek tilidagi onlayn ta'lim platformasi. Rollar: mehmon, o'quvchi, o'qituvchi, admin.

## Texnologiyalar

| Qism | Texnologiya |
| --- | --- |
| Frontend | React 19, Vite, TypeScript, Tailwind CSS 4, i18next (uz, keyin ru), Lenis (silliq skroll) va GSAP (`data-reveal` animatsiyalari, `web/src/lib/motion`) |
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
npx wrangler d1 create ixtidor-db           # chiqqan database_id ni wrangler.jsonc ga qo'ying (baza nomi loyihaning eski nomidan qolgan: Cloudflare'da bazani qayta nomlab bo'lmaydi)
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
3. Kod saytga kiritiladi, HttpOnly sessiya cookie o'rnatiladi. Kirish muddati kirilgan paytdan hisoblanadi: admin 12 soat, o'qituvchi 6 soat, o'quvchi 3 soat (`SESSION_HOURS`, `worker/src/lib/session.ts`).

Qo'shimcha qoidalar:

- **Kirgach qaytish:** yopiq sahifa (masalan dars havolasi) yoki kurs sahifasidan kirishga o'tgan foydalanuvchi kirgach o'sha sahifaga qaytadi (`web/src/lib/returnTo.ts`; faqat saytning ichki manzili qabul qilinadi). Mehmon pullik kurs narxini bosgan bo'lsa, kirgach chat ochilib, shu kurs bo'yicha murojaat o'zi yuboriladi.
- **Sessiya tugashi:** har qanday so'rov `401` qaytarsa, foydalanuvchi chiqariladi, yopiq sahifadan kirish sahifasiga o'tkaziladi va sababi yoziladi. Tugmalar xatoda jim qolmaydi: yozilish, dars bosqichini yakunlash va test topshirishda xabar chiqadi.
- **Kirish limiti:** bitta IP dan 10 daqiqada 60 ta kirish so'rovi (`MAX_REQUESTS_PER_IP`), bitta Wi-Fi'dagi sinf to'liq kira olishi uchun. Kodni topishga urinish alohida cheklangan (5 ta).
- **Shartlar va maxfiylik:** `/shartlar` va `/maxfiylik` sahifalari, matni ikki tilda `web/src/content/legal.ts` da. Yangi turdagi ma'lumot saqlana boshlasa yoki to'lov tartibi o'zgarsa, shu fayl ham yangilanadi.
- **Bosh sahifadagi ko'rsatkichlar** qo'lda yozilmaydi: kurslar soni bazadan olinadi, e'lon qilingan kurs bo'lmasa ko'rsatilmaydi.

### Adminni tayinlash

1. Botga `/id` yozing: u Telegram ID raqamingizni aytadi.
2. Uni `wrangler.jsonc` dagi `ADMIN_TELEGRAM_IDS` ga yozing (bir nechta bo'lsa, vergul bilan) va qayta deploy qiling.
   admin.trymerge.uz dagi «Adminni ochish» shu ro'yxatdagi admin nomidan kodsiz kiritadi (`GET /api/auth/trymerge`, bir martalik 60 soniyalik ruxsat).
3. Saytga Telegram orqali kiring: siz admin bo'lasiz. Boshqa rollarni admin panelidan berish mumkin.

Avvalgi `/admin <maxfiy so'z>` buyrug'i xavfsizlik uchun olib tashlandi. `ADMIN_CLAIM_SECRET` o'rnatilgan bo'lsa, uni o'chiring:
`npx wrangler secret delete ADMIN_CLAIM_SECRET`.

### Bot buyruqlari va eslatmalar

- `/start`: saytdan kelgan havola bilan kirish kodini oladi; havolasiz bosilsa, qisqa yo'riqnoma.
- `/stop` va `/resume`: kalendar eslatmalarini o'chirish va qayta yoqish (kirish kodlari baribir keladi).
- `/id`: Telegram ID raqami. `/help`: buyruqlar ro'yxati.

Eslatmalar cron orqali har 10 daqiqada yuboriladi: vaqtli tadbirlar 3 soat oldin, butun kunlik tadbirlar va laboratoriya
muddatlari 24 soat oldin. Laboratoriya eslatmasi faqat kursga yozilgan va testni hali topshirmaganlarga boradi.
Kun bo'yi davom etadigan tadbirda soat ko'rsatilmaydi («24/12, kun bo'yi»).

**Vaqti o'zgargan tadbir:** eslatma yuborilgandan keyin tadbir vaqti tahrirlansa, eslatma olganlarga keyingi cron'da
«Vaqti o'zgardi» xabari boradi, yangi vaqt yaqinlashganda esa odatdagi eslatma qayta yuboriladi (`markEventMoved`,
`reminder_log` dagi `moved:<id>` yozuvlari xabarni kutayotganlar ro'yxati).

**Til:** bot xabarlari (kirish kodi, eslatmalar, buyruq javoblari) foydalanuvchi tilida (`users.locale`). Til saytdan olinadi:
kirish paytida saytda tanlangan til kirish so'roviga yoziladi (`login_requests.locale`) va hisobga saqlanadi; kirgan
foydalanuvchi tilni almashtirsa `POST /api/auth/locale` chaqiriladi. Saytda til tanlanmagan bo'lsa hisobdagi til, yangi
foydalanuvchida esa Telegram ilovasi tili ishlatiladi. «Hamma uchun» tadbirlarni har kimga alohida emas, kanalga bitta
post qilib chiqarish uchun botni kanalga administrator qilib qo'shing va `wrangler.jsonc` da `TELEGRAM_CHANNEL_ID` ni yoqing.

> Bot tokeni, API kalitlari va boshqa maxfiy qiymatlar hech qachon repozitoriyga yozilmaydi.
> Mahalliy sinov uchun ular `.dev.vars` faylida saqlanadi (u `.gitignore` da).

## Laboratoriya qo'shish (admin)

Admin paneli: `/admin`. Laboratoriya 5 qismdan iborat bo'lishi mumkin:

1. **Video:** YouTube'dagi **Unlisted** video havolasi. Transkripsiya uchun YouTube Studio > Subtitrlar dan `.vtt` yoki `.srt` faylni yuklab, formaga tanlang. Video ostida o'qilayotgan qator jonli belgilanadi, qatorni bosish videoni shu joyga o'tkazadi.
2. **Prezentatsiya:** PDF havolasi yoki Google Slides havolasi (avtomatik `embed` ko'rinishiga o'tkaziladi).
3. **Mashq (ixtiyoriy):** yangi alifbo va klaviatura mashqlari, pastdagi «Mashq darslari» bo'limiga qarang. Mashqning o'zi to'liq dars bo'la oladi.
4. **Test:** savollar va variantlar, to'g'ri javob belgilanadi. Baholash serverda. Savollar va variantlar har ochilganda aralashtiriladi (`?shuffle=1`, javob savol id si bilan yuboriladi). Yiqilganda faqat umumiy foiz ko'rsatiladi; to'g'ri javoblar va izohlar faqat test topshirilgach ochiladi. Ketma-ket yiqilgandan keyin kutish: 1, 5, so'ng 15 daqiqa (`worker/src/lib/testGuard.ts`).
5. **Simulyatsiya (ixtiyoriy):** brauzerda ishlaydigan simulyatsiya havolasi (masalan, PhET), sandbox iframe ichida.

Formada har bir matnning ruscha varianti bor (nom, qisqacha tavsif, savol matni, test variantlari: «Variantlarning ruscha matni»). Ruscha matn kiritilmasa rus tilidagi o'quvchi o'zbekchasini ko'radi. Saqlashda yuborilmagan maydon o'zgarmaydi. Havola `https://` bilan boshlanmasa server `400 invalid_url` va maydon nomini qaytaradi, forma o'sha maydonni belgilaydi (jimgina o'chirib yuborilmaydi).

E'lon qilinmagan kursni admin va kurs o'qituvchisi sayt sahifasida qoralama sifatida ko'ra oladi. E'lon qilingan kurs keyin saytdan olinsa, u yozilgan o'quvchilar uchun **arxiv** bo'lib qoladi: darslari ochiq, sertifikat olish mumkin, yangi o'quvchi esa uni ko'rmaydi va yozila olmaydi. Bepul kursning darsini ochgan o'quvchi kursga o'zi yoziladi.

**E'lon qilish shartlari:** bo'sh darsni (video, prezentatsiya, mashq, test va simulyatsiyaning hech biri yo'q) e'lon qilib bo'lmaydi (`400 lab_empty`); dars kursga yoki attestatsiya faniga biriktirilgan bo'lishi kerak (`lab_unattached`); kursni saytga chiqarish uchun unda kamida bitta tayyor dars bo'lishi kerak (`course_no_labs`).

**Sinov rejimi:** hali o'quvchilarga ko'rinmaydigan darsni admin va kurs o'qituvchisi «Ochish» orqali o'quvchi ko'zi bilan sinab ko'radi. Test tekshiriladi va to'g'ri javoblar ko'rsatiladi, lekin natija, urinishlar va XP saqlanmaydi.

**Kursni o'chirish:** o'quvchisi bor kursni o'chirishdan oldin oynada darslar va o'quvchilar soni ko'rsatiladi. To'langan (pullik, yozilgan o'quvchisi bor) kurs o'chirilmaydi (`409 paid_course_in_use`): uni saytdan olib, arxivga o'tkazing.

**Saqlanmagan o'zgarishlar:** dars formasida o'zgarish bo'lsa, sahifadan chiqishda ogohlantirish chiqadi (brauzerning «Orqaga» tugmasi bundan mustasno).

XP: video 90% ko'rilganda +30, prezentatsiya +30, mashq (aniqlik ≥ o'tish bali) +30, test ≥ o'tish bali +40, simulyatsiya +20. Har bir mukofot bir marta beriladi; daraja = har 500 XP.

## Mashq darslari (yangi alifbo va klaviatura)

Darsning mashq qismi bir necha bosqichdan iborat. Admin yoki o'qituvchi dars formasidagi «Mashq» bo'limida bosqich turini tanlaydi va mazmunni har qatorga bittadan yozadi.

| Tur (`kind`) | O'quvchi nima qiladi | Qatorda nima yoziladi |
| --- | --- | --- |
| `meet` | harfning eski va yangi shaklini ko'radi (baholanmaydi) | harf va unga misollar: `ş şahar quş` |
| `gap` | tushib qolgan harfni tanlaydi | yangi harfi bor bitta so'z |
| `convert` | eski yozuvdagi so'zni yangi alifboda teradi | so'z yoki qisqa ibora |
| `spot` | gapda eski yozuvda qolgan so'zni topadi | bitta gap |
| `keys` | yangi tugmalarni ko'rsatma bilan bosadi | tugma mashqi: `şşş ççç` |
| `text` | matnni ko'chirib yozadi | bitta gap |

- **Tillar:** asosiysi yangi o'zbek lotini, yana inglizcha va ruscha bor. Tilni dars formasidagi «Mashq tili» belgilaydi, har tilning klaviaturasi, harf hisobi va zaif harflari alohida. `gap`, `convert`, `spot` eski yozuvga tayangani uchun faqat o'zbekchada. Yangi til qo'shish: `shared/languages.ts` ga alifbosi, `web/src/lib/practice/keyboards.ts` ga klaviaturasi, tarjimalardagi `practice.languages` ga nomi. O'ngdan chapga yoziladigan tillar (arab) uchun matn yo'nalishi alohida ishlanishi kerak.
- **O'zbekcha mazmun faqat yangi alifboda saqlanadi** (`labs.practice_json`), amaldagi yozuvni sayt o'zi hosil qiladi (`shared/alphabet.ts`). Eski yozuvda kiritilsa forma ogohlantiradi va bir bosishda o'giradi. Yangi imlo qoidalari chiqmaguncha «Isʼhoq» kabi bahsli so'zlar darsga qo'yilmaydi.
- **Haqiqiy aniqlik:** faqat birinchi bosish (birinchi tanlov) hisoblanadi, umumiy natija bosqichlar o'rtachasi. O'tish bali darsning «O'tish bali»dan olinadi. Qoida server va brauzer uchun bitta faylda: `shared/practice.ts`.
- **Saqlash:** `POST /api/labs/:id/practice` mashq oxirida bir marta yuboriladi (har bosishda emas), `practice_results` ga bitta yozuv tushadi va 180 kundan keyin tozalanadi. Internet uzilsa natija sahifada turadi, «Qayta yuborish» bilan jo'natiladi. Mashq brauzerda bajarilgani uchun server har harfni ko'rmaydi: mazmunga mos kelmaydigan yoki odam uddalay olmaydigan tezlikdagi natijani rad etadi. Shu sababli sertifikatli kursning yakunida serverda baholanadigan test ham bo'lsin.
- **Qaramasdan yozish (kompyuter):** ekrandagi klaviatura tugmalari haqiqiysidek joylashgan, F va J da belgi bor, qaysi barmoq bosishi aytiladi. «Qaramasdan yozish» belgisi klaviatura rasmini yashiradi, shunda tugma va barmoq faqat xatodan keyin aytiladi.
- **Bosh harf, raqam va belgilar:** `keys` va `text` bosqichida «Bosh harflar Shift bilan yozilsin» belgisi yoqilsa (`caps: true`) bosh harf faqat Shift bilan qabul qilinadi, qaysi Shift va qaysi barmoq ekani aytiladi. Raqamlar qatori va Shift tugmalari rasmda faqat matnda kerak bo'lsa chiqadi. Telefonda Shift yo'q, shuning uchun u yerda bosh va kichik harf farqlanmaydi; faqat yozishdan iborat dars telefonda ochilsa, u kompyuter uchun ekani aytiladi.
- **Zaif harflar:** oxirgi 30 ta mashqdagi harf aniqligidan hisoblanadi. Kabinetda «Mashq natijalari» kartasi, `/mashq/zaif-harflar` da shu harflardan tuzilgan shaxsiy mashq bor (`GET/POST /api/practice/weak`, XP berilmaydi).
- **Klaviatura tartibi:** yangi alifbo uchun yagona rasmiy tartib hali tasdiqlanmagan, shuning uchun u kodga yozilmagan: `web/src/lib/practice/keyboards.ts` dagi ro'yxat. Asosiysi hozir Ğ = [, Ş = ], Ö = ;, Ç = ' («taxminiy» belgisi bilan): Senatda yangi harflarni `[ ] \ ; '` hududiga qo'yish taklif qilingan, lekin qaysi harf qaysi tugmada bo'lishi aytilmagan. O'quvchi boshqa tartibni tanlashi mumkin. Standart chiqsa, ro'yxat boshiga qo'shiladi, darslarni qayta yozish shart emas. Kompyuterga hech narsa o'rnatish shart emas: inglizcha va ruscha klaviaturada ham tugma o'rni bo'yicha ishlaydi.

**Tayyor kurslar** (`content/<nom>.json`):

| Nom | Kurs | Darslar |
| --- | --- | --- |
| `yangi-alifbo` | Yangi o'zbek alifbosi, birinchi bo'lim | 10 dars, yakuniy test |
| `klaviatura-ozbekcha` | Klaviaturada qaramasdan yozish: o'zbekcha | 24 dars, yakuniy test |
| `klaviatura-inglizcha` | Klaviaturada qaramasdan yozish: inglizcha | 24 dars, yakuniy test |
| `klaviatura-ruscha` | Klaviaturada qaramasdan yozish: ruscha | 24 dars, yakuniy test |

O'zbekcha klaviatura kursi faqat o'rni o'zgarmaydigan tugmalarni o'rgatadi (Ö, Ğ, Ş, Ç yo'q): yangi harflarning darslari rasmiy tartib tasdiqlangach qo'shiladi. Kurslarni bazaga qoralama qilib qo'shish:

```bash
npm run content:sql                              # JSON o'zgargan bo'lsa SQL ni yangilaydi
npm run content:remote                           # hammasini saytning bazasiga qo'shadi
npm run content:remote -- klaviatura-ozbekcha    # faqat bittasini
```

Kurslar saytda ko'rinmaydi va narxi yo'q. `/admin/kurslar` da darslarni tekshirasiz, **avval narxini qo'yasiz**, keyin e'lon qilasiz: narxsiz e'lon qilingan kurs bepul bo'ladi. Birinchi dars bepul sinov darsi: saytga kirgan har kim ochadi. Buyruqni qayta ishlatish xavfsiz, bor kurs va darslarga tegmaydi. Har dars `letters` maydonida o'zining yangi belgilarini aytadi; test mazmunda hali o'tilmagan harf uchramasligini tekshiradi.

## Darslar ketma-ketligi

Kurs darslari tartib bilan ochiladi: dars yopiq turadi, toki undan oldingi hamma darslardan o'tilmaguncha. Testi yoki mashqi bor darsdan o'tish uchun test (mashq) topshirilishi, qolganida barcha materiallar ko'rilishi kerak (`LAB_PASSED`, `worker/src/lib/progress.ts`). Qulfni server tekshiradi: yopiq dars havola bilan ham ochilmaydi (403 `lesson_locked`). Admin va kurs muallifiga hamma dars ochiq; pullik kursning bepul tanishuv darsi ham navbatsiz ochiq.

Dars ichida bo'limlar ham tartib bilan ochiladi (video, taqdimot, matn, test): `web/src/lib/lessonParts.ts`. Bu tartib faqat sahifada, dars qulfi esa serverda tekshiriladi.

## Test topshirish

Savollar bittadan chiqadi, har biriga 30 soniya (`QUESTION_SEC`, `shared/quiz.ts`). O'quvchi oldingi savolga qaytib, uning qolgan vaqti ichida javobini o'zgartira oladi. Vaqt `POST /api/labs/:id/test/start` dan boshlab serverda hisoblanadi (`lab_progress.test_started_at`, 0017-migratsiya): sahifani yangilash vaqtni qaytarmaydi, muddatidan kech yuborilgan javob baholanmaydi (409 `test_expired`). Har savolning alohida vaqtini brauzer yuritadi, server umumiy muddatni (savollar soni × 30 soniya) tekshiradi.

Test butun ekranda o'tadi (`web/src/lib/examLock.ts`). Boshqa oynaga o'tish, butun ekrandan chiqish yoki sahifani yangilash sezilib sanaladi, savollar o'quvchi qaytguncha yashiriladi, 3-chiqishda (`MAX_EXITS`) test belgilangan javoblar bilan yakunlanadi. Brauzer sahifaga kompyuterni to'liq qulflashga ruxsat bermaydi; chiqishlar brauzerda sanaladi. iPhone Safari'da butun ekran yo'q, u yerda faqat chiqish seziladi.

## O'qituvchi studiyasi

O'qituvchi (`teacher` roli) kabinetdagi "Kurslarim" va "Laboratoriyalarim" bo'limlarida (`/oqituvchi/...`) o'z kurslarini o'zi yuritadi. API: `/api/teach/*`.

- **Kurs yaratish:** yangi kurs har doim qoralama bo'lib, o'qituvchining o'ziga biriktirilib saqlanadi.
- **Tasdiqlash:** kursni saytga chiqarish adminda qoladi. O'qituvchi darslarni qo'shib «Tekshiruvga yuborish»ni bosadi; admin «Tasdiqlash» (kurs va uning tayyor darslari saytga chiqadi) yoki izoh yozib «Qaytarish»ni tanlaydi. Holatlar: **Qoralama → Tekshiruvda → Qaytarildi (izoh bilan) → Nashr qilingan**. Har o'tishda tegishli tomonga bildirishnoma boradi.
- **E'lon qilingan kursga yangi dars:** u ham admin tasdig'idan o'tadi. O'qituvchi «Nashr qilish»ni belgilab saqlasa, dars «Tekshiruvda» bo'ladi va admin tasdiqlamaguncha o'quvchilarga ko'rinmaydi. Avval tasdiqlangan darsni tahrirlash qayta tasdiq talab qilmaydi.
- **O'quvchilar faolligi:** kurslar ro'yxatidagi o'quvchilar soni bosilsa (`/oqituvchi/kurslar/<id>/oquvchilar`), har bir o'quvchi nechta darsni boshlagani, nechta testni topshirgani, o'rtacha bali va so'nggi faolligi ko'rinadi. API: `GET /api/teach/courses/:id/students`.
- **Darslar:** o'qituvchi faqat o'z kurslariga dars qo'shadi va tahrirlaydi; talablar admin bilan bir xil (YouTube video, https havolalar, 100 tagacha savol). Attestatsiya faniga biriktira olmaydi.
- **Ko'rinish:** tasdiqlanmagan kursning darsi "e'lon qilingan" bo'lsa ham o'quvchiga ochilmaydi. O'qituvchi o'z darsini oldindan ko'ra oladi.
- **O'chirish:** o'qituvchi faqat tasdiqlanmagan va o'quvchisi yo'q kursni, hamda o'quvchilar natijasi yo'q darsni o'chiradi. Qolganini admin o'chiradi.
- Admin panel va uning imkoniyatlari o'zgarmagan.

## Sertifikatlar

- **Shart:** kursdagi e'lon qilingan, testi yoki mashqi bor har bir laboratoriya bajarilgan bo'lsin: testi topshirilgan, mashqi o'tish balidan o'tgan (ikkalasi bor darsda ikkalasi ham; ikkalasi ham yo'q laboratoriya hisobga kirmaydi; kamida bitta shunday laboratoriya kerak). Shaxsiy kabinetdagi «bajarildi» hisobi, «Sertifikat tayyor» bildirishnomasi va attestatsiya fanlaridagi o'zlashtirish ham aynan shu qoida bilan hisoblanadi (`worker/src/lib/progress.ts`).
- **Olish:** o'quvchi kurs sahifasida ism-familiyasini tasdiqlab "Sertifikatni olish"ni bosadi. Ism keyin o'zgarmaydi; bir kursga bitta sertifikat.
- **Tekshirish:** har sertifikatning raqami bor (`ZE-XXXXX-XXXXX`). `/sertifikat/<raqam>` sahifasi kirishsiz ochiladi, QR kod shu sahifaga olib boradi.
- **Chop etish:** sertifikat sahifasidagi tugma A4 albom varaq chiqaradi (brauzerda "PDF sifatida saqlash").
- **Admin bo'limi:** `/admin/sertifikatlar`: berilgan sertifikatlar ro'yxati, ism, kurs yoki raqam bo'yicha qidiruv, «Bekor qilish» (ixtiyoriy izoh bilan) va «Tiklash». Bekor qilingan sertifikatning tekshirish sahifasi uni haqiqiy emas deb ko'rsatadi.
- Ism va kurs nomi berilgan paytdagi holatida saqlanadi: kurs keyin o'zgarsa yoki o'chirilsa ham sertifikat o'zgarmaydi.

## Foydalanuvchilar, bannerlar va e'lonlar (admin)

- **Foydalanuvchilar:** ro'yxat sahifalab beriladi (50 tadan), jami va bloklanganlar soni haqiqiy. Qidiruv: to'liq ism-familiya (ikkala tartibda), kirill harflarda katta-kichikligidan qat'i nazar, `@username` va Telegram ID. Rolni o'zgartirish va bloklash oldidan oqibati yozilgan tasdiq oynasi chiqadi.
- **Bannerlar:** belgi, izoh va tugma matnining ruscha varianti hamda ko'rsatish muddati (boshlanish va tugash, Toshkent vaqti) formada.
- **E'lonlar:** sarlavha va matnning ruscha varianti; rus tilidagi foydalanuvchi shuni ko'radi.
- Boshqaruv sahifalarida (`/admin`, `/oqituvchi`) chat tugmasi yashiriladi.

## Bildirishnomalar va bosh panel

Header'dagi qo'ng'iroqcha (rejim tugmasi yonida) kirgan foydalanuvchiga yangiliklarni ko'rsatadi. Ro'yxat har so'rovda mavjud ma'lumotdan yig'iladi (`GET /api/notifications`); qo'lda yoziladigani faqat admin e'lonlari.

- **Hammaga:** yaqin 7 kundagi kalendar tadbirlari (kalendardagi ko'rish qoidasi bilan).
- **O'quvchiga:** yozilgan kursidagi topshirilmagan darsning yaqin muddati, yozilgandan keyin qo'shilgan yangi dars (14 kun), berilgan sertifikat (30 kun).
- **O'qituvchiga:** kursi tasdiqlangani (`courses.published_at`), kurslariga shu haftada yozilganlar soni.
- **Adminga:** tasdiq kutayotgan kurslar soni (o'qituvchisi va kamida bitta darsi bor qoralamalar), chatda operator javobini kutayotgan suhbatlar soni.
- **Tavsiyalar (o'quvchiga):** boshlangan kursda 3 kundan beri dars o'tilmagan bo'lsa keyingi dars («Davom eting», 30 kungacha); kurs testlari tugab, sertifikat olinmagan bo'lsa «Sertifikat tayyor».
- **E'lonlar:** admin `/admin/elonlar` sahifasida yozadi (sarlavha, matn, kimlarga: hammaga, o'quvchilarga yoki o'qituvchilarga). E'lon qo'ng'iroqchada 30 kun ko'rinadi; Telegramga yuborilmaydi.

Ro'yxat ochilganda `POST /api/notifications/seen` `users.notifications_seen_at` ni yangilaydi; undan keyin paydo bo'lganlar o'qilmagan hisoblanadi. Ko'pi bilan 20 ta yozuv qaytadi.

Bosh panel (`/panel`) rolga qarab farq qiladi: o'quv bloklari (XP, seriya, nishonlar, kurslarim, sertifikatlar) o'quvchiga doim, admin va o'qituvchiga esa faqat o'zi ham kursga yozilgan yoki ball to'plagan bo'lsa ko'rinadi. Admin platforma statistikasi va tasdiq kutayotgan kurslarni, o'qituvchi o'zi o'qitayotgan kurslarni ko'radi.

## Pullik kurslar

Kursga narx admin panelidagi kurs shaklida qo'yiladi (`courses.price`, so'mda; bo'sh yoki 0 bo'lsa bepul). Onlayn to'lov yo'q: to'lov operator bilan kelishiladi.

- Pullik kursda **bepul tanishuv darsi** (`labs.is_free_preview`) hammaga ochiq, qolganlari qulflangan. Belgi kursning birinchi yaratilgan darsiga o'zi qo'yiladi va uni faqat admin o'zgartiradi (dars shaklida); tartib raqamini almashtirish pullik darsni ochmaydi. Qulf: `GET /api/labs/:id`, bajarish va test `402 payment_required` qaytaradi. O'quvchi o'zi yozila olmaydi, sertifikat ham kirish ochilgandan keyingina beriladi.
- Kurs sahifasidagi narx tugmasi (masalan «2 400 000 so'm») chatni ochadi va operatorga «shu kursni sotib olmoqchiman» degan murojaat yuboradi.
- To'lovni olgach admin `/admin/chatlar` dagi suhbatda **Kirishni ochish** ni bosadi va kursni **o'zi tanlaydi** (suhbatda faqat oxirgi so'ralgan kurs saqlanadi, shuning uchun server `courseId` siz so'rovni rad etadi), summa, to'lov usuli va izohni yozadi. Shundan keyin kurs to'liq ochiladi.
- Har bir ochish `course_payments` jurnaliga yoziladi: kim, qaysi kurs, qancha, qaysi usulda, kim ochgan; yopilganda kim va nima sababdan. Jurnal va kirishni boshqarish `/admin/foydalanuvchilar` dagi **Kurslari** oynasida (`GET /api/admin/users/:id/enrollments`, `POST .../enroll`, `DELETE .../enroll/:courseId`).
- Admin va kursning o'z o'qituvchisi to'lovsiz ko'radi. Kurs pullik qilinishidan oldin yozilgan o'quvchilarning kirishi saqlanadi.

## Chat: AI yordamchi va operator

Saytning o'ng past burchagida doimiy chat turadi (`web/src/components/chat/ChatWidget.tsx`, `/api/chat`).

- **AI yordamchi:** Cloudflare Workers AI (`wrangler.jsonc` dagi `ai` binding, model `worker/src/lib/assistant.ts` da). Unga platforma qoidalari va bazadagi e'lon qilingan kurslar (narxi bilan) beriladi, shuning uchun narxni o'ylab topmaydi. Bepul tarifda kuniga 10 000 neyron bor (bitta javob taxminan 10 neyron); limit tugasa yoki xato bo'lsa chat operator va telefon raqamini taklif qiladi.
- **Mehmon** (kirmagan): faqat AI bilan gaplashadi, suhbat saqlanmaydi, kuniga 15 ta savol. Hisob brauzer bo'yicha (bitta Wi-Fi'dagi sinfda limit umumiy bo'lib qolmasin), bitta IP dan jami 150 ta. **Kirgan foydalanuvchi:** suhbati saqlanadi, operatorga yoza oladi; AI dan kuniga 60 ta javob oladi (`USER_DAILY`), operator bilan yozishma cheklanmaydi. Kun Toshkent vaqti bo'yicha yangilanadi.
- **Operator:** admin. Javobni `/admin/chatlar` sahifasida yoki Telegram botida yozadi: bot har murojaatni adminlarga yuboradi, admin o'sha xabarga «Reply» qilsa javob saytdagi chatga tushadi. Foydalanuvchi chat oynasini yopgan bo'lsa, operator javobi haqida unga bot orqali qisqa xabar va saytga havola (`/?chat=1`) boradi: bitta yo'qlik davrida bir marta (`notifyUserOfReply`). «AI yordamchiga qaytish» bosilsa suhbat adminda javob kutayotgan bo'lib qolmaydi.
- **Onlayn/oflayn:** `/admin/chatlar` ochiq turganda operator avtomatik onlayn (oxirgi 90 soniya). Telegramdan ishlaganda botga `/online` va `/offline` yuboriladi (yoki sahifadagi belgi); qo'lda yoqilgan holat 12 soatdan keyin o'zi o'chadi (`MANUAL_TTL_MS`). Operator onlayn bo'lib, hali yozmayotgan bo'lsa chatda «javobini kuting», faqat haqiqatan yozayotganda «Operator yozmoqda» chiqadi. Holat chat oynasining yuqori o'ng burchagida ko'rinadi; oflaynda telefon raqami (`shared/contact.ts`) taklif qilinadi.
- Tizim xabarlari bazada kod sifatida saqlanadi (`operator_waiting`, `operator_offline`, `access_granted:<kurs nomi>` va h.k.) va ikki tilda ko'rsatiladi.

## Telegram profil rasmi

Kirishda bot foydalanuvchining Telegram profil rasmini oladi (`getUserProfilePhotos`), kichik nusxasini bazaga saqlaydi (`user_photos`) va sayt uni `/api/avatar/:id` orqali ko'rsatadi (faqat kirganlarga). Rasm 7 kunda bir marta yangilanadi. Foydalanuvchi maxfiylik sozlamasida rasmni yashirgan bo'lsa yoki rasm qo'ymagan bo'lsa, ismining bosh harfi ko'rinadi. Bot tokeni sozlanmagan muhitda (masalan lokalda) bu qadam o'tkazib yuboriladi.

## Kalendar

`/kalendar` (mehmondan tashqari barcha rollar). Oy, hafta va ro'yxat ko'rinishlari, tanlangan kun paneli, `.ics` eksport.

| Rol | Ko'radi | Issiqlik xaritasi |
| --- | --- | --- |
| O'quvchi | umumiy va o'z kurslari tadbirlari, laboratoriya muddatlari (bajarilgani ✓) | kunlik XP |
| O'qituvchi | o'z kurslari tadbirlari, qaysi kuni kim qaysi kursga qo'shilgani; o'z kursi uchun jonli dars/konsultatsiya yaratadi | kursga yozilganlar |
| Admin | barcha tadbirlar; kunlik ro'yxatdan o'tish, faol foydalanuvchi, yozilish, topshirilgan lab | tanlanadigan ko'rsatkich |

Telegram eslatmalari: Cron har 10 daqiqada ishlaydi (`*/10 * * * *`, `wrangler.jsonc`) va vaqtli tadbirlardan 3 soat, butun kunlik tadbirlardan 24 soat oldin xabar yuboradi.
Bepul tarifda bitta ishga tushishda 50 ta tashqi so'rov mumkinligi sababli har ishga tushishda 40 tagacha xabar yuboriladi (Workers Paid da oshirish mumkin).
Shu cron soatiga bir marta eskirgan yozuvlarni ham tozalaydi: muddati o'tgan sessiyalar, bir kundan eski kirish so'rovlari va bir haftadan eski mehmon chat hisoblagichlari (`worker/src/cleanup.ts`).

Tadbir yaratishda boshlanish vaqti o'tib ketgan bo'lsa, forma ogohlantiradi va tasdiq so'raydi (o'tgan tadbirga eslatma yuborilmaydi). Kalendardagi dars va kurs nomlari sayt tilida chiqadi.

## Dars bosqichlari va XP tekshiruvi

- Video, prezentatsiya va simulyatsiya uchun XP faqat dars ochilgandan keyin eng kam ko'rish vaqti o'tgach beriladi (video 30, prezentatsiya va simulyatsiya 15 soniya; `worker/src/lib/testGuard.ts`, `MIN_VIEW_MS`). Ertaroq kelgan so'rov `429 too_early` oladi; sahifa kutib, o'zi qayta yuboradi.
- Simulyatsiya bajarilgani eslab qolinadi (`lab_progress.sim_done_at`).
- Test javoblari savol `id` si bilan yuboriladi. O'quvchi testni ochgandan keyin savollar tahrirlansa, javob baholanmaydi va urinish hisoblanmaydi: sahifa testni yangidan yuklaydi (`409 test_changed`).
- Taqdimot va simulyatsiya `sandbox` cheklovli iframe ichida ochiladi.

## Profil

`/profil`: ism va familiyani o'zgartirish (shundan keyin Telegramdagi ism uni qayta yozmaydi), sayt tili, Telegram eslatmalarini o'chirish yoki yoqish (botdagi `/stop` va `/resume` bilan bir xil), boshqa qurilmalardan chiqish va hisobni o'chirish.

Hisobni saytdan faqat o'quvchi o'chiradi. To'lov yozuvi bo'lmasa hisob butunlay o'chadi; to'lov yozuvi bo'lsa qator saqlanadi (to'lov jurnali uchun), shaxsiy ma'lumotlar va o'qish natijalari o'chiriladi (`worker/src/lib/account.ts`). O'chirilgandan keyin shu Telegram hisobi bilan kirilsa, yangi bo'sh hisob ochiladi.

## Qidiruv tizimlari va xavfsizlik sarlavhalari

- `web/public/robots.txt`: kabinet, admin va API yopiq; `/sitemap.xml` ni Worker bazadan yig'adi (doimiy sahifalar, e'lon qilingan kurslar, faol attestatsiya fanlari).
- Har bir sahifaning o'z sarlavhasi va `canonical` havolasi bor (`web/src/components/layout/Seo.tsx`). Sayt bitta sahifali ilova bo'lgani uchun noma'lum manzil ham 200 qaytaradi; bunday sahifa va kirish talab qiladigan sahifalarga `noindex` qo'yiladi.
- `web/public/_headers`: HTML va statik fayllar uchun `Content-Security-Policy`, `X-Frame-Options`, `Referrer-Policy` va boshqalar. Yangi tashqi skript yoki shrift manbasi qo'shilsa, CSP ro'yxatiga ham yoziladi.
- Eski `edu.ruzmetov.workers.dev` manzilida ochilgan sahifa asosiy domenga yo'naltiriladi (`shared/contact.ts`, `LEGACY_HOSTS`); API o'sha manzilda ishlayveradi (Telegram webhook shu manzilga ulangan bo'lishi mumkin).
- Asosiy manzil, operator telefoni va bot nomi bitta faylda: `shared/contact.ts`.
