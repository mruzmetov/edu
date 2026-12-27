import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Trans, useTranslation } from 'react-i18next'
import { chosenLocale } from '../../i18n'
import type { PublicUser } from '../../../../shared/types'
import { ApiError, apiPost } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { useBanners } from '../../lib/useBanners'
import { DEFAULT_AFTER_LOGIN, clearReturn, clearSessionExpired, peekReturn, rememberReturn, safePath, wasSessionExpired } from '../../lib/returnTo'
import { BannerCarousel } from '../../components/home/BannerCarousel'
import { Logo } from '../../components/brand/Logo'
import { QrCode } from '../../components/learn/QrCode'
import { TelegramIcon } from '../../components/brand/TelegramIcon'
import { Icon } from '../../components/icons/Icon'
import { Button, Container, ErrorNote } from '../../components/ui'

/** Yangi havola olishdan oldin kutish (dizayn: 60 s) */
const RESEND_SECONDS = 60

interface StartResponse {
  requestId: string
  botUrl: string
}

export function LoginPage() {
  const { t } = useTranslation()
  const { user, setUser } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  // Qayerdan kelgan bo'lsa, kirgach o'sha sahifaga qaytadi (dars yoki kurs havolasi)
  const from = safePath((location.state as { from?: unknown } | null)?.from)
  const [target] = useState(() => from ?? peekReturn() ?? DEFAULT_AFTER_LOGIN)
  const [expired] = useState(wasSessionExpired)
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

  useEffect(() => {
    if (from) rememberReturn(from)
  }, [from])

  if (user) return <Navigate to={target} replace />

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
      // Til faqat foydalanuvchi uni o'zi tanlagan bo'lsa yuboriladi: bot kodni shu tilda yozadi
      const r = await apiPost<StartResponse>('/auth/telegram/start', { lang: chosenLocale() ?? undefined })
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
      clearReturn()
      clearSessionExpired()
      setUser(r.user)
      navigate(target, { replace: true })
    } catch (err) {
      setError(errorText(err))
      if (err instanceof ApiError && ['expired', 'too_many_attempts'].includes(err.code)) setRequest(null)
    } finally {
      setBusy(false)
    }
  }

  const points = t('pub.login.points', { returnObjects: true }) as unknown

  return (
    <Container className="grid min-h-[calc(100dvh-4rem)] gap-8 py-10 lg:grid-cols-2 lg:items-stretch lg:py-14">
      {/* Chap tomon: binafsha gradientli onboarding paneli va login bannerlari (faqat katta ekranda) */}
      <aside aria-labelledby="login-side-title" data-reveal="scale" className="bg-brand-gradient relative hidden overflow-hidden rounded-[2rem] p-8 text-white shadow-pop lg:flex lg:flex-col xl:p-10">
        <div className="pointer-events-none absolute -top-24 -right-20 size-80 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-16 size-80 rounded-full bg-rose-300/25 blur-3xl" />
        <p className="relative text-xs font-bold tracking-[0.18em] text-white/70 uppercase">{t('pub.login.sideEyebrow')}</p>
        <h2 id="login-side-title" className="relative mt-3 max-w-md text-3xl leading-tight font-extrabold tracking-tight xl:text-4xl">
          {t('pub.login.sideTitle')}
        </h2>
        <p className="relative mt-3 max-w-md text-white/80">{t('pub.login.sideText')}</p>
        {Array.isArray(points) && (
          <ul className="relative mt-6 space-y-3">
            {(points as string[]).map((p) => (
              <li key={p} className="flex items-start gap-3 text-sm">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-white/15">
                  <Icon name="check" className="size-3.5" />
                </span>
                <span className="pt-0.5">{p}</span>
              </li>
            ))}
          </ul>
        )}
        {banners && banners.length > 0 && (
          <div className="relative mt-auto pt-8">
            <BannerCarousel banners={banners} className="min-h-[240px]" />
          </div>
        )}
      </aside>

      <section className="flex items-center justify-center">
        <div data-reveal className="w-full max-w-md rounded-[2rem] border border-ink-100/8 bg-ink-900 p-8 shadow-pop sm:p-10">
          <Logo />
          <h1 className="mt-8 text-3xl font-extrabold tracking-tight text-ink-100">{t('auth.title')}</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-300">{t('auth.subtitle')}</p>

          {!request ? (
            <Button size="lg" block onClick={start} disabled={busy} className="mt-8">
              <TelegramIcon />
              {busy ? t('auth.opening') : t('auth.telegramButton')}
            </Button>
          ) : (
            <form onSubmit={verify} className="mt-8 space-y-5">
              <ol className="space-y-3 text-sm text-ink-100">
                {[t('auth.step1'), t('auth.step2')].map((s, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-bold text-brand-700">{i + 1}</span>
                    <span className="pt-0.5">{s}</span>
                  </li>
                ))}
              </ol>
              <div className="hidden items-center gap-4 rounded-2xl border border-ink-100/8 bg-ink-950 p-3 sm:flex">
                <QrCode value={request.botUrl} label={t('auth.qrAlt')} className="size-28 shrink-0" />
                <p className="text-sm text-ink-300">{t('auth.qr')}</p>
              </div>
              <a href={request.botUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-semibold text-brand-700 hover:underline">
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
                  aria-describedby="code-hint"
                  className="mt-2 w-full rounded-2xl border border-ink-100/12 bg-ink-950 px-4 py-3.5 text-center font-mono text-2xl tracking-[0.5em] text-ink-100 transition placeholder:text-ink-500 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 focus:outline-none"
                />
                <p id="code-hint" className="mt-1.5 text-xs text-ink-500">
                  {t('pub.login.codeHint')}
                </p>
              </div>
              <Button type="submit" size="lg" block disabled={busy || code.length !== 6}>
                {busy ? t('auth.checking') : t('auth.submit')}
              </Button>
              <button
                type="button"
                onClick={start}
                disabled={cooldown > 0 || busy}
                className="w-full text-xs font-semibold text-ink-300 hover:text-brand-700 disabled:cursor-not-allowed disabled:text-ink-500"
              >
                {cooldown > 0 ? t('auth.resendIn', { s: cooldown }) : t('auth.newLink')}
              </button>
            </form>
          )}

          {error && <ErrorNote className="mt-5">{error}</ErrorNote>}
          {expired && !error && !request && (
            <p role="status" className="mt-5 rounded-2xl border border-brand-500/20 bg-brand-50 px-4 py-3 text-sm text-ink-300">
              {t('auth.sessionExpired')}
            </p>
          )}
          <p className="mt-8 text-xs leading-relaxed text-ink-500">
            <Trans
              i18nKey="auth.termsRich"
              components={{
                terms: <Link to="/shartlar" className="font-semibold text-brand-700 hover:underline" />,
                privacy: <Link to="/maxfiylik" className="font-semibold text-brand-700 hover:underline" />,
              }}
            />
          </p>
          <Link to="/qanday-ishlaydi" className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:underline">
            {t('pub.login.howLink')}
            <Icon name="arrowRight" className="size-3.5" />
          </Link>
        </div>
      </section>
    </Container>
  )
}
