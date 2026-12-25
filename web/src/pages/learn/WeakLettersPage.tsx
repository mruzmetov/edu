import { useTranslation } from 'react-i18next'
import type { Practice, PracticeResult } from '../../../../shared/practice'
import { apiPost } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { PageHeader } from '../../components/layout/PageHeader'
import { PracticeRunner, type PracticeOutcome } from '../../components/practice/PracticeRunner'
import { WeakLetters } from '../../components/practice/WeakLetters'
import { Icon } from '../../components/icons/Icon'
import { ButtonLink, Container, EmptyState, ErrorNote, Skeleton } from '../../components/ui'

interface Weak {
  results: number
  weak: { letter: string; accuracy: number; count: number }[]
  practice: Practice | null
  rev: string | null
}

/** Shaxsiy mashq: o'quvchining oxirgi natijalaridagi zaif harflardan tuziladi. Har "Qaytadan"da so'zlar yangilanadi */
export function WeakLettersPage() {
  const { t } = useTranslation()
  const { data, error, loading, reload } = useApi<Weak>('/practice/weak')

  return (
    <>
      <PageHeader crumbs={[{ label: t('sidebar.dashboard'), to: '/panel' }, { label: t('practice.weak.crumb') }]} title={t('practice.weak.title')} lead={t('practice.weak.lead')} />
      <Container className="py-8 lg:py-10">
        {error ? (
          <ErrorNote>{t('errors.unknown')}</ErrorNote>
        ) : !data || loading ? (
          <Skeleton className="h-72 rounded-3xl" />
        ) : !data.practice || !data.rev ? (
          <EmptyState
            icon="keyboard"
            title={t('practice.weak.empty')}
            text={t('practice.weak.emptyText')}
            action={
              <ButtonLink to="/kurslar" variant="soft">
                {t('dashboard.browse')}
                <Icon name="arrowRight" className="size-4" />
              </ButtonLink>
            }
          />
        ) : (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
            <PracticeRunner
              key={data.rev}
              practice={data.practice}
              rev={data.rev}
              autoStart
              onSubmit={(body: PracticeResult) => apiPost<PracticeOutcome>('/practice/weak', { ...body, practice: data.practice })}
              onAgain={reload}
            />
            <aside className="rounded-3xl border border-ink-100/8 bg-ink-900 p-5 shadow-card">
              <h2 className="text-base font-bold text-ink-100">{t('practice.weak.letters')}</h2>
              {data.weak.length > 0 ? <WeakLetters items={data.weak} className="mt-4" /> : <p className="mt-2 text-sm text-ink-300">{t('practice.weak.none')}</p>}
            </aside>
          </div>
        )}
      </Container>
    </>
  )
}
