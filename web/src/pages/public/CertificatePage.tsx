import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApi } from '../../lib/useApi'
import { formatDay } from '../../lib/learning'
import { tashkentDayKey } from '../../lib/dates'
import { QrCode } from '../../components/learn/QrCode'
import { Icon } from '../../components/icons/Icon'
import { Badge, Button, Container, EmptyState, Skeleton } from '../../components/ui'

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

  if (error) {
    return (
      <Container className="py-20">
        <EmptyState icon="shield" title={t('certificate.notFound')} />
      </Container>
    )
  }
  if (!data) {
    return (
      <div className="mx-auto w-full max-w-4xl px-5 py-10">
        <Skeleton className="h-[28rem] rounded-3xl" />
      </div>
    )
  }

  const issued = formatDay(tashkentDayKey(new Date(data.issuedAt.replace(' ', 'T') + 'Z')), i18n.language, true)

  const copy = async () => {
    await navigator.clipboard?.writeText(url).catch(() => {})
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-5 py-10 print:max-w-none print:p-0">
      <div className="mb-5 flex flex-wrap items-center gap-3 print:hidden">
        <Badge tone="success">
          <Icon name="checkCircle" className="size-3.5" />
          {t('certificate.verified')}
        </Badge>
        <span className="flex-1" />
        <Button variant="outline" size="sm" onClick={copy}>
          {copied ? t('certificate.copied') : t('certificate.copy')}
        </Button>
        <Button size="sm" onClick={() => window.print()}>
          <Icon name="download" className="size-4" />
          {t('certificate.print')}
        </Button>
      </div>

      <article className="relative overflow-hidden rounded-3xl border border-ink-100/10 bg-ink-900 p-8 shadow-pop sm:p-12 print:rounded-none print:border-0 print:shadow-none">
        <div aria-hidden="true" className="absolute -top-24 -right-24 size-72 rounded-full bg-gradient-to-br from-lavender-300/60 to-rose-300/40 blur-2xl" />
        <div aria-hidden="true" className="absolute -bottom-28 -left-20 size-72 rounded-full bg-gradient-to-br from-sand-300/50 to-brand-100/60 blur-2xl" />
        <div className="relative">
          <div className="flex items-center gap-2">
            <img src="/brand/zinnuraxon-emblem.svg" alt="" width={52} height={52} className="size-12 dark:hidden" />
            <img src="/brand/zinnuraxon-emblem-dark.svg" alt="" width={52} height={52} className="hidden size-12 dark:block" />
            <span className="leading-none">
              <span className="font-brand block text-2xl font-bold tracking-tight text-ink-100">{t('brand.short')}</span>
              <span className="font-brand-sub mt-1 block text-[10px] font-medium tracking-[0.22em] text-ink-300 uppercase">{t('brand.suffix')}</span>
            </span>
          </div>

          <p className="mt-10 text-xs font-bold tracking-[0.2em] text-brand-600 uppercase">{t('certificate.title')}</p>
          <p className="mt-4 text-ink-300">{t('certificate.awarded')}</p>
          <h1 className="mt-2 text-4xl font-extrabold tracking-tight text-ink-100 sm:text-5xl">{data.holder}</h1>
          <p className="mt-4 text-ink-300">{t('certificate.completed')}</p>
          <h2 className="mt-2 text-2xl font-bold text-ink-100 sm:text-3xl">
            <Link to={`/kurslar/${data.course.slug}`} className="hover:text-brand-600">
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
    </div>
  )
}
