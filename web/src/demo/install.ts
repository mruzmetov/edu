/**
 * Demo rejimi (faqat `npm run build:demo`): /api so'rovlarini brauzer ichida
 * namunaviy javoblar bilan qaytaradi. Haqiqiy server va baza ishlatilmaydi.
 */
import fixtures from './fixtures.json'

type Json = Record<string, unknown>
const fx = fixtures as Record<string, Json>
let loggedIn = false
const enrolled = new Set<string>()

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

function lookup(path: string, lang: string): Json | undefined {
  const ru = lang === 'ru' ? '|ru' : ''
  if (loggedIn && fx[`${path}|auth`]) return fx[`${path}|auth`]
  return fx[path + ru] ?? fx[path]
}

function courseBySlugOrId(key: string): Json | undefined {
  const list = (fx['/courses']?.data ?? []) as Json[]
  return list.find((c) => c.slug === key || String(c.id) === key)
}

async function handle(url: URL, method: string, body: Json): Promise<Response> {
  const path = url.pathname.replace(/^\/api/, '')
  const lang = url.searchParams.get('lang') ?? 'uz'

  if (method === 'GET') {
    if (path === '/auth/me') return json(loggedIn ? fx['/auth/me|auth'] : { user: null })
    if (path === '/banners') return json(fx[`/banners|${url.searchParams.get('placement')}${lang === 'ru' ? '|ru' : ''}`] ?? { data: [] })
    if (path === '/calendar') return json(fx['/calendar|auth'] ?? { events: [], deadlines: [], activity: [] })
    const m = path.match(/^\/courses\/([^/]+)$/)
    if (m) {
      const base = lookup(path, lang)
      if (!base) return json({ error: 'not_found' }, 404)
      return json({ ...base, enrolled: loggedIn && enrolled.has(m[1]) })
    }
    const hit = lookup(path, lang)
    if (hit && !('__status' in hit)) return json(hit)
    if (path.startsWith('/site/blog/') || path.startsWith('/attestation/subjects/') || path.startsWith('/fields/')) return json({ error: 'not_found' }, 404)
    return json({ error: 'demo_unavailable' }, 404)
  }

  if (path === '/auth/telegram/start') return json({ requestId: 'demo', botUrl: 'https://t.me/ixtidor_bot' })
  if (path === '/auth/telegram/verify') {
    if (!/^\d{6}$/.test(String(body.code ?? ''))) return json({ error: 'invalid_code' }, 400)
    loggedIn = true
    return json(fx['/auth/me|auth'])
  }
  if (path === '/auth/logout') {
    loggedIn = false
    return json({ ok: true })
  }
  if (path === '/site/leads') {
    const name = String(body.name ?? '').trim()
    const digits = String(body.phone ?? '').replace(/\D/g, '')
    if (name.length < 2) return json({ error: 'invalid_name' }, 400)
    if (digits.length < 7 || digits.length > 15) return json({ error: 'invalid_phone' }, 400)
    if (body.courseId != null && !loggedIn) return json({ error: 'unauthorized' }, 401)
    return json({ ok: true }, 201)
  }
  const en = path.match(/^\/courses\/(\d+)\/enroll$/)
  if (en) {
    if (!loggedIn) return json({ error: 'unauthorized' }, 401)
    const c = courseBySlugOrId(en[1])
    if (!c) return json({ error: 'not_found' }, 404)
    if (Number(c.price) > 0) return json({ error: 'payment_required' }, 402)
    enrolled.add(String(c.slug))
    return json({ ok: true })
  }
  return json({ error: 'demo_readonly' }, 403)
}

export function installDemoApi() {
  const real = window.fetch.bind(window)
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const url = new URL(raw, 'https://demo.local')
    if (!url.pathname.startsWith('/api/') || (url.host !== 'demo.local' && url.host !== location.host)) return real(input, init)
    const method = (init?.method ?? 'GET').toUpperCase()
    let body: Json = {}
    try {
      body = init?.body ? JSON.parse(String(init.body)) : {}
    } catch {
      /* bo'sh */
    }
    await new Promise((r) => setTimeout(r, 120))
    return handle(url, method, body)
  }
}
