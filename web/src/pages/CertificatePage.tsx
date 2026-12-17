import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApi } from '../lib/useApi'
import { QrCode } from '../components/QrCode'
import { formatDay } from '../lib/learning'
import { tashkentDayKey } from '../lib/dates'

interface Cert {
  code: string
  issuedAt: string
  holder: string
  course: { slug: string; title: string; labs: number }
  teacher: string | null
}

/** Ochiq tekshiriladigan sertifikat sahifasi (Coursera/edX uslubida): havola + QR, chop etish/PDF */
export function CertificatePage() {
  const { code } = useParams()
  const { t, i18n } = useTranslation()
  const { data, error } = useApi<Cert>(`/certificates/verify/${encodeURIComponent(code ?? '')}?lang=${i18n.language}`)
  const [copied, setCopied] = useState(false)
  const url = typeof window !== 'undefined' ? `${window.location.origin}/sertifikat/${code}` : ''

  if (error) return <p className="mx-auto max-w-3xl px-5 py-20 text-center text-ink-300">{t('certificate.notFound')}</p>
  if (!data) return <div className="mx-auto mt-14 h-[28rem] max-w-4xl animate-pulse rounded-3xl bg-ink-900" />

  const issued = formatDay(tashkentDayKey(new Date(data.issuedAt.replace(' ', 'T') + 'Z')), i18n.language, true)

  const copy = async () => {
    await navigator.clipboard?.writeText(url).catch(() => {})
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }

  return (
    <section className="mx-auto max-w-4xl px-5 py-10 print:p-0">
      <div className="mb-5 flex flex-wrap items-center gap-3 print:hidden">
        <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-sm font-bold text-emerald-700">{t('certificate.verified')}</span>
        <span className="flex-1" />
        <button type="button" onClick={copy} className="rounded-full border border-ink-100/20 px-4 py-2 text-sm font-semibold text-ink-100 hover:border-brand-400">
          {copied ? t('certificate.copied') : t('certificate.copy')}
        </button>
        <button type="button" onClick={() => window.print()} className="rounded-full bg-brand-500 px-4 py-2 text-sm font-bold text-white hover:bg-brand-400">
          {t('certificate.print')}
        </button>
      </div>

      <article className="relative overflow-hidden rounded-3xl border border-ink-100/10 bg-ink-900 p-8 shadow-xl shadow-brand-500/5 sm:p-12 print:rounded-none print:border-0 print:shadow-none">
        <div aria-hidden="true" className="absolute -top-24 -right-24 size-72 rounded-full bg-gradient-to-br from-lavender-300/70 to-rose-300/50 blur-2xl" />
        <div aria-hidden="true" className="absolute -bottom-28 -left-20 size-72 rounded-full bg-gradient-to-br from-sand-300/60 to-brand-100 blur-2xl" />
        <div className="relative">
          <div className="flex items-center gap-3">
            <img src="/brand/ixtidor-mark.svg" alt="" width={44} height={44} className="size-11" />
            <span className="leading-none">
              <span className="font-brand block text-2xl font-bold tracking-tight text-ink-100">{t('brand.short')}</span>
              <span className="font-brand-sub mt-1 block text-[10px] font-medium tracking-[0.22em] text-ink-300 uppercase">{t('brand.suffix')}</span>
            </span>
          </div>

          <p className="mt-10 text-xs font-bold tracking-[0.2em] text-brand-600 uppercase">{t('certificate.title')}</p>
          <p className="mt-4 text-ink-300">{t('certificate.awarded')}</p>
          <h1 className="mt-2 text-4xl font-extrabold text-ink-100 sm:text-5xl">{data.holder}</h1>
          <p className="mt-4 text-ink-300">{t('certificate.completed')}</p>
          <h2 className="mt-2 text-2xl font-bold text-ink-100 sm:text-3xl">
            <Link to={`/kurslar/${data.course.slug}`} className="hover:text-brand-600 print:no-underline">
              {data.course.title}
            </Link>
          </h2>
          <p className="mt-2 text-sm text-ink-500">{t('certificate.labs', { n: data.course.labs })}</p>

          <div className="mt-10 flex flex-col gap-6 border-t border-ink-100/10 pt-6 sm:flex-row sm:items-end">
            <dl className="grid flex-1 grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs font-semibold text-ink-500 uppercase">{t('certificate.issued')}</dt>
                <dd className="mt-1 font-bold text-ink-100">{issued}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-ink-500 uppercase">{t('certificate.code')}</dt>
                <dd className="mt-1 font-mono font-bold text-ink-100">{data.code}</dd>
              </div>
              {data.teacher && (
                <div>
                  <dt className="text-xs font-semibold text-ink-500 uppercase">{t('certificate.teacher')}</dt>
                  <dd className="mt-1 font-bold text-ink-100">{data.teacher}</dd>
                </div>
              )}
            </dl>
            <div className="flex items-center gap-3">
              <p className="max-w-48 text-xs text-ink-500">{t('certificate.verifyHint')}</p>
              <QrCode value={url} label={t('certificate.code')} className="size-28" />
            </div>
          </div>
        </div>
      </article>
    </section>
  )
}
