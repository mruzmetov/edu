import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Icon } from '../icons/Icon'
import { Button, ButtonLink, ErrorNote, Field, Input, ProgressBar } from '../ui'
import { ApiError, apiPost } from '../../lib/api'
import { useApi } from '../../lib/useApi'

interface Status {
  total: number
  done: number
  eligible: boolean
  certificate: { code: string; issuedAt: string } | null
  suggestedName: string
}

const shell = 'rounded-3xl border border-brand-200 bg-brand-50 p-5'

function Title({ children }: { children: string }) {
  return (
    <p className="flex items-center gap-2 text-sm font-bold text-ink-100">
      <Icon name="award" className="size-4 text-brand-600" />
      {children}
    </p>
  )
}

/**
 * Kurs sahifasidagi sertifikat bloki. Mehmonga: nima berilishi; o'quvchiga: nechta test qolgani,
 * hammasi topshirilgach ism kiritib olish, berilgan bo'lsa ko'rish.
 */
export function CertificateCard({ courseId, signedIn, hasTests }: { courseId: number; signedIn: boolean; hasTests: boolean }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { data, reload } = useApi<Status>(signedIn ? `/certificates/course/${courseId}` : null)
  const [name, setName] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  if (!hasTests) return null
  if (!signedIn)
    return (
      <div data-reveal className={shell}>
        <Title>{t('cert.card.title')}</Title>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-300">{t('cert.card.guest')}</p>
      </div>
    )
  if (!data || data.total === 0) return null

  if (data.certificate)
    return (
      <div data-reveal className={shell}>
        <Title>{t('cert.card.issued')}</Title>
        <p className="mt-1.5 font-mono text-sm font-bold tracking-wider text-brand-700">{data.certificate.code}</p>
        <ButtonLink to={`/sertifikat/${data.certificate.code}`} block className="mt-4">
          {t('cert.card.view')}
          <Icon name="arrowRight" className="size-4" />
        </ButtonLink>
      </div>
    )

  if (!data.eligible)
    return (
      <div data-reveal className={shell}>
        <Title>{t('cert.card.title')}</Title>
        <p className="mt-1.5 text-sm font-semibold text-ink-100">{t('cert.card.progress', { done: data.done, total: data.total })}</p>
        <ProgressBar value={(data.done / data.total) * 100} label={t('cert.card.title')} className="mt-2.5" />
        <p className="mt-2.5 text-sm leading-relaxed text-ink-300">{t('cert.card.progressHint')}</p>
      </div>
    )

  const value = name ?? data.suggestedName
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setProblem(null)
    try {
      const r = await apiPost<{ code: string }>('/certificates', { courseId, fullName: value })
      navigate(`/sertifikat/${r.code}`)
    } catch (err) {
      const code = err instanceof ApiError ? err.code : 'unknown'
      setProblem(code === 'invalid_name' ? t('cert.card.invalidName') : code === 'not_eligible' ? t('cert.card.notEligible') : t('errors.unknown'))
      if (code === 'not_eligible') reload()
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className={shell}>
      <Title>{t('cert.card.title')}</Title>
      <p className="mt-1.5 text-sm font-semibold text-emerald-700">{t('cert.card.ready')}</p>
      <div className="mt-4">
        <Field label={t('cert.card.nameLabel')} hint={t('cert.card.nameHint')}>
          <Input value={value} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} autoComplete="name" />
        </Field>
      </div>
      {problem && <ErrorNote className="mt-3">{problem}</ErrorNote>}
      <Button type="submit" block disabled={busy} className="mt-4">
        <Icon name="award" className="size-4" />
        {t('cert.card.get')}
      </Button>
    </form>
  )
}
