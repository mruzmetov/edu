import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Icon } from '../../components/icons/Icon'
import { PageHeader } from '../../components/layout/PageHeader'
import { LabStepList, type LabItem } from '../../components/public/LabStepList'
import { ButtonLink, Container, EmptyState, Skeleton } from '../../components/ui'
import { useAuth } from '../../lib/auth'
import { loginState } from '../../lib/returnTo'
import { useApi } from '../../lib/useApi'
import { usePageTitle } from '../../components/layout/Seo'

interface SubjectDetail {
  subject: { id: number; slug: string; name: string; description: string | null; category: string; icon: string | null }
  labs: LabItem[]
}

export function SubjectPage() {
  const { slug } = useParams()
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const { data, error } = useApi<SubjectDetail>(`/attestation/subjects/${slug}?lang=${i18n.language}`)
  usePageTitle(data?.subject.name)

  if (error)
    return (
      <Container className="py-20">
        <EmptyState
          icon="award"
          title={t('notFound.title')}
          action={
            <ButtonLink to="/attestatsiya" variant="outline">
              {t('attestation.back')}
            </ButtonLink>
          }
        />
      </Container>
    )
  if (!data)
    return (
      <Container className="space-y-4 py-14" aria-busy="true">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="mt-8 h-64" />
      </Container>
    )
  const { subject, labs } = data

  return (
    <>
      <PageHeader
        crumbs={[{ label: t('attestation.title'), to: '/attestatsiya' }, { label: subject.name }]}
        eyebrow={subject.category}
        title={
          <span className="flex items-center gap-4">
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-ink-900 text-3xl shadow-card sm:size-16" aria-hidden="true">
              {subject.icon ?? '📘'}
            </span>
            {subject.name}
          </span>
        }
        lead={subject.description ?? undefined}
        actions={
          <ButtonLink to="/attestatsiya" variant="outline">
            <Icon name="chevronLeft" className="size-4" />
            {t('attestation.back')}
          </ButtonLink>
        }
      />

      <Container className="py-12">
        <div className="max-w-5xl">
        {!user && (
          <div className="mb-8 flex flex-col items-start gap-4 rounded-3xl border border-brand-100 bg-brand-50/70 p-5 sm:flex-row sm:items-center">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-500 text-white">
              <Icon name="user" className="size-5" />
            </span>
            <p className="flex-1 text-sm font-medium text-brand-800">{t('attestation.loginHint')}</p>
            <ButtonLink to="/kirish" state={loginState(`/attestatsiya/${slug}`)} size="sm">
              {t('pub.common.telegramLogin')}
            </ButtonLink>
          </div>
        )}

        <section aria-labelledby="subject-labs">
          <h2 id="subject-labs" className="text-2xl font-extrabold tracking-tight text-ink-100">
            {t('pub.subject.labsTitle')}
          </h2>
          <p className="mt-1.5 text-sm text-ink-500">{t('pub.subject.labsLead')}</p>
          <div className="mt-6">
            {labs.length === 0 ? <EmptyState icon="flask" title={t('attestation.empty')} /> : <LabStepList labs={labs} signedIn={!!user} />}
          </div>
        </section>
        </div>
      </Container>
    </>
  )
}
