import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { csrf } from 'hono/csrf'
import { secureHeaders } from 'hono/secure-headers'
import { type AppEnv, loadUser } from './lib/session'
import { banners } from './routes/banners'
import { auth } from './routes/auth'
import { telegram } from './routes/telegram'
import { admin } from './routes/admin'
import { adminContent } from './routes/adminContent'
import { teach } from './routes/teach'
import { notifications } from './routes/notifications'
import { avatar } from './routes/avatar'
import { chat } from './routes/chat'
import { adminChat } from './routes/adminChat'
import { announcements } from './routes/announcements'
import { courses } from './routes/courses'
import { labs } from './routes/labs'
import { practice } from './routes/practice'
import { dashboard } from './routes/dashboard'
import { calendar } from './routes/calendar'
import { attestation } from './routes/attestation'
import { leaderboard, review } from './routes/learning'
import { certificates } from './routes/certificates'
import { sendReminders } from './reminders'
import { cleanup } from './cleanup'
import { sitemap } from './routes/seo'
import type { Env } from './env'

const app = new Hono<AppEnv>().basePath('/api')

app.use('*', secureHeaders())
// Telegram webhook brauzerdan kelmaydi: CSRF va sessiyadan oldin ulanadi
app.route('/telegram', telegram)

app.use('*', csrf())
app.use('*', loadUser)

app.get('/health', (c) => c.json({ ok: true, app: c.env.APP_NAME }))
app.route('/banners', banners)
app.route('/auth', auth)
app.route('/courses', courses)
app.route('/labs', labs)
app.route('/practice', practice)
app.route('/dashboard', dashboard)
app.route('/calendar', calendar)
app.route('/attestation', attestation)
app.route('/review', review)
app.route('/leaderboard', leaderboard)
app.route('/certificates', certificates)
app.route('/notifications', notifications)
app.route('/avatar', avatar)
app.route('/chat', chat)
app.route('/admin/chat', adminChat)
app.route('/admin/announcements', announcements)
app.route('/admin', admin)
app.route('/admin', adminContent)
app.route('/teach', teach)

app.notFound((c) => c.json({ error: 'not_found' }, 404))
app.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ error: err.message || 'http_error' }, err.status)
  console.error(err)
  return c.json({ error: 'internal_error' }, 500)
})

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext) {
    // /api dan tashqari Worker'ga faqat sitemap keladi (wrangler.jsonc: run_worker_first); qolgan sahifalar statik
    if (new URL(request.url).pathname === '/sitemap.xml') return sitemap(env)
    return app.fetch(request, env, ctx)
  },
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(sendReminders(env))
    // Muddati o'tgan sessiyalar va eski yozuvlar (soatiga bir marta)
    ctx.waitUntil(cleanup(env))
  },
} satisfies ExportedHandler<Env>
