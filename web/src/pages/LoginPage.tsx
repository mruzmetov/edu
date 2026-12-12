import { useEffect, useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { PublicUser } from '../../../shared/types'
import { ApiError, apiPost } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useBanners } from '../lib/useBanners'
import { BannerCarousel } from '../components/BannerCarousel'
import { Logo } from '../components/Logo'
import { QrCode } from '../components/QrCode'

/** Yangi havola olishdan oldin kutish (dizayn: 60 s) */
const RESEND_SECONDS = 60

interface StartResponse {
  requestId: string
  botUrl: string
}

function TelegramIcon({ className = 'size-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="currentColor"
        d="M21.94 4.3 18.7 19.6c-.24 1.08-.88 1.34-1.79.84l-4.94-3.64-2.38 2.3c-.26.26-.48.48-.99.48l.35-5.03 9.15-8.27c.4-.35-.09-.55-.62-.2L6.17 13.2 1.3 11.68c-1.06-.33-1.08-1.06.22-1.57L20.55 2.8c.88-.33 1.65.2 1.39 1.5Z"
      />
    </svg>
  )
}

export function LoginPage() {
  const { t } = useTranslation()
  const { user, setUser } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  // Kirishdan keyin foydalanuvchi kelgan sahifaga qaytadi (faqat ichki yo'llar)
  const from = (location.state as { from?: unknown } | null)?.from
  const backTo = typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') && from !== '/kirish' ? from : '/panel'
  const banners = useBanners('login')
  const [request, setRequest] = useState<StartResponse | null>(null)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (cooldown <= 0) return
    const id = window.setTimeout(() => setCooldown((s) => s - 1), 1000)
    return () => window.clearTimeout(id)
  }, [cooldown])

  if (user) return <Navigate to={backTo} replace />

  const errorText = (e: unknown) => {
    if (e instanceof ApiError) {
      const key = `auth.errors.${e.code}`
      const n = typeof e.data.attemptsLeft === 'number' ? e.data.attemptsLeft : 0
      const msg = t(key, { n })
      return msg === key ? t('auth.errors.unknown') : msg
    }
    return t('auth.errors.unknown')
  }

  async function start() {
    setError(null)
    setBusy(true)
    // Oyna sinxron ochiladi, aks holda brauzer popup ni bloklaydi
    const win = window.open('about:blank', '_blank')
    try {
      const r = await apiPost<StartResponse>('/auth/telegram/start')
      setRequest(r)
      setCode('')
      setCooldown(RESEND_SECONDS)
      if (win) win.location.href = r.botUrl
      else window.location.href = r.botUrl
    } catch (e) {
      win?.close()
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  async function verify(e: FormEvent) {
    e.preventDefault()
    if (!request) return
    setError(null)
    setBusy(true)
    try {
      const r = await apiPost<{ user: PublicUser }>('/auth/telegram/verify', { requestId: request.requestId, code })
      setUser(r.user)
      navigate(backTo, { replace: true })
    } catch (err) {
      setError(errorText(err))
      if (err instanceof ApiError && ['expired', 'too_many_attempts'].includes(err.code)) setRequest(null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto grid min-h-[calc(100dvh-4rem)] max-w-7xl gap-8 px-5 py-10 lg:grid-cols-2 lg:items-stretch">
      <BannerCarousel banners={banners} className="hidden min-h-[520px] lg:block" />

      <section className="flex items-center justify-center">
        <div className="w-full max-w-md rounded-3xl border border-ink-100/10 bg-ink-900 p-8 shadow-2xl shadow-ink-100/10">
          <Logo />
          <h1 className="mt-8 text-3xl font-extrabold text-ink-100">{t('auth.title')}</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-300">{t('auth.subtitle')}</p>

          {!request ? (
            <button
              type="button"
              onClick={start}
              disabled={busy}
              className="mt-8 flex w-full items-center justify-center gap-3 rounded-full bg-brand-500 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-brand-500/25 transition hover:bg-brand-600 disabled:opacity-60"
            >
              <TelegramIcon />
              {busy ? t('auth.opening') : t('auth.telegramButton')}
            </button>
          ) : (
            <form onSubmit={verify} className="mt-8 space-y-5">
              <ol className="space-y-3 text-sm text-ink-100">
                {[t('auth.step1'), t('auth.step2')].map((s, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-500/20 text-xs font-bold text-brand-600">
                      {i + 1}
                    </span>
                    <span className="pt-0.5">{s}</span>
                  </li>
                ))}
              </ol>
              <div className="hidden items-center gap-4 rounded-2xl border border-ink-100/10 bg-ink-950 p-3 sm:flex">
                <QrCode value={request.botUrl} label={t('auth.qrAlt')} className="size-28 shrink-0" />
                <p className="text-sm text-ink-300">{t('auth.qr')}</p>
              </div>
              <a
                href={request.botUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 text-sm font-semibold text-brand-600 hover:underline"
              >
                <TelegramIcon className="size-4" />
                {t('auth.reopen')}
              </a>
              <div>
                <label htmlFor="code" className="text-xs font-semibold tracking-wide text-ink-300 uppercase">
                  {t('auth.codeLabel')}
                </label>
                <input
                  id="code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  placeholder="••••••"
                  className="mt-2 w-full rounded-2xl border border-ink-100/10 bg-ink-950 px-4 py-3.5 text-center font-mono text-2xl tracking-[0.5em] text-ink-100 placeholder:text-ink-700 focus:border-brand-400 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={busy || code.length !== 6}
                className="w-full rounded-full bg-brand-500 px-5 py-3.5 text-sm font-bold text-white uppercase transition hover:bg-brand-400 disabled:opacity-50"
              >
                {busy ? t('auth.checking') : t('auth.submit')}
              </button>
              <button
                type="button"
                onClick={start}
                disabled={cooldown > 0 || busy}
                className="w-full text-xs font-semibold text-ink-300 hover:text-ink-100 disabled:cursor-not-allowed disabled:text-ink-500"
              >
                {cooldown > 0 ? t('auth.resendIn', { s: cooldown }) : t('auth.newLink')}
              </button>
            </form>
          )}

          {error && (
            <p role="alert" className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700">
              {error}
            </p>
          )}
          <p className="mt-8 text-xs text-ink-500">{t('auth.terms')}</p>
        </div>
      </section>
    </div>
  )
}
