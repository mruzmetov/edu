import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CertificateSheet, type CertificateData } from '../../components/cert/CertificateSheet'
import { Icon } from '../../components/icons/Icon'
import { Breadcrumbs } from '../../components/layout/PageHeader'
import { Button, ButtonLink, Container, EmptyState, Skeleton } from '../../components/ui'
import { longDate } from '../../lib/dates'
import { useApi } from '../../lib/useApi'

/**
 * Sertifikat sahifasi: egasi uchun ko'rish va chop etish, boshqalar uchun tekshirish (QR kod shu sahifaga olib keladi).
 * Kirish talab qilinmaydi.
 */
export function CertificatePage() {
  const { code = '' } = useParams()
  const { t, i18n } = useTranslation()
  const { data, error, loading } = useApi<CertificateData>(`/certificates/${encodeURIComponent(code)}?lang=${i18n.language}`)
  const [copied, setCopied] = useState(false)

  // Chop etishda varaq A4 albom bo'lib chiqadi (faqat shu sahifa ochiq turganda)
  useEffect(() => {
    const style = document.createElement('style')
    style.textContent = '@page { size: A4 landscape; margin: 0; }'
    document.head.appendChild(style)
    return () => style.remove()
  }, [])

  if (loading && !data)
    return (
      <Container className="space-y-5 py-12" aria-busy="true">
        <Skeleton className="h-5 w-56" />
        <Skeleton className="h-24" />
        <Skeleton className="aspect-[297/210] w-full" />
      </Container>
    )

  if (error || !data)
    return (
      <Container className="py-20">
        <EmptyState
          icon="award"
          title={t('cert.notFound')}
          text={t('cert.notFoundText')}
          action={
            <ButtonLink to="/kurslar" variant="outline">
              {t('cert.allCourses')}
            </ButtonLink>
          }
        />
      </Container>
    )

  const verifyUrl = `${window.location.origin}/sertifikat/${data.code}`
  const dateText = longDate(data.issuedAt, i18n.language)
  const copy = async () => {
    await navigator.clipboard?.writeText(verifyUrl).catch(() => {})
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2500)
  }

  return (
    <Container className="cert-page py-10 lg:py-12">
      <div className="print:hidden">
        <Breadcrumbs items={[{ label: t('cert.crumb') }, { label: data.code }]} />

        <div
          role="status"
          className={`mt-6 flex flex-wrap items-center gap-x-6 gap-y-4 rounded-3xl border p-5 sm:p-6 ${
            data.valid ? 'border-emerald-500/30 bg-emerald-500/10' : 'border-red-500/30 bg-red-500/10'
          }`}
        >
          <span className={`grid size-12 shrink-0 place-items-center rounded-2xl ${data.valid ? 'bg-emerald-500/15 text-emerald-700' : 'bg-red-500/15 text-red-700'}`}>
            <Icon name={data.valid ? 'checkCircle' : 'close'} className="size-7" />
          </span>
          <div className="min-w-0 flex-1 basis-64">
            <h1 className="text-xl font-extrabold tracking-tight text-ink-100 sm:text-2xl">{data.valid ? t('cert.valid') : t('cert.revoked')}</h1>
            <p className="mt-1 text-sm text-ink-300">{data.valid ? t('cert.validText') : t('cert.revokedText')}</p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button onClick={() => window.print()}>
              <Icon name="download" className="size-4" />
              {t('cert.print')}
            </Button>
            <Button variant="outline" onClick={copy}>
              <Icon name={copied ? 'check' : 'external'} className="size-4" />
              <span aria-live="polite">{copied ? t('cert.copied') : t('cert.copyLink')}</span>
            </Button>
          </div>
        </div>

        <dl className="mt-5 grid gap-x-6 gap-y-4 rounded-3xl border border-ink-100/8 bg-ink-900 p-5 text-sm sm:grid-cols-2 sm:p-6 lg:grid-cols-4">
          <div>
            <dt className="text-xs font-bold tracking-wide text-ink-500 uppercase">{t('cert.holder')}</dt>
            <dd className="mt-1 font-bold break-words text-ink-100">{data.fullName}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold tracking-wide text-ink-500 uppercase">{t('cert.course')}</dt>
            <dd className="mt-1 font-bold break-words text-ink-100">{data.courseTitle}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold tracking-wide text-ink-500 uppercase">{t('cert.date')}</dt>
            <dd className="mt-1 font-bold text-ink-100">{dateText}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold tracking-wide text-ink-500 uppercase">{t('cert.code')}</dt>
            <dd className="mt-1 font-mono font-bold tracking-wider text-ink-100">{data.code}</dd>
          </div>
        </dl>
      </div>

      <div className="cert-frame mt-8">
        <CertificateSheet cert={data} verifyUrl={verifyUrl} dateText={dateText} />
      </div>

      {data.courseSlug && (
        <p className="mt-8 text-center print:hidden">
          <ButtonLink to={`/kurslar/${data.courseSlug}`} variant="soft">
            {t('cert.openCourse')}
            <Icon name="arrowRight" className="size-4" />
          </ButtonLink>
        </p>
      )}
    </Container>
  )
}
