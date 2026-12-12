# Ixtidor Akademiyasi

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
npx wrangler secret put TELEGRAM_BOT_TOKEN   # tokenni faqat shu yerda kiriting
npm run deploy
```

> Bot tokeni, API kalitlari va boshqa maxfiy qiymatlar hech qachon repozitoriyga yozilmaydi.
> Mahalliy sinov uchun ular `.dev.vars` faylida saqlanadi (u `.gitignore` da).
