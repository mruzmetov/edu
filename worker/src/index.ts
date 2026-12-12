import { Hono } from 'hono'
import type { Env } from './env'
import { banners } from './routes/banners'

const app = new Hono<{ Bindings: Env }>().basePath('/api')

app.get('/health', (c) => c.json({ ok: true, app: c.env.APP_NAME }))
app.route('/banners', banners)

app.notFound((c) => c.json({ error: 'not_found' }, 404))
app.onError((err, c) => {
  console.error(err)
  return c.json({ error: 'internal_error' }, 500)
})

export default app
