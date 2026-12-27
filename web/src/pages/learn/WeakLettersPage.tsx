import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LANGUAGES, type LanguageId } from '../../../../shared/languages'
import type { Practice, PracticeResult } from '../../../../shared/practice'
import { apiPost } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { PageHeader } from '../../components/layout/PageHeader'
import { PracticeRunner, type PracticeOutcome } from '../../components/practice/PracticeRunner'
import { WeakLetters } from '../../components/practice/WeakLetters'
import { Icon } from '../../components/icons/Icon'
import { ButtonLink, Container, EmptyState, ErrorNote, Skeleton, cx } from '../../components/ui'

interface Weak {
  /** Ko'rsatilayotgan til va o'quvchi mashq qilgan tillar */
  lang: LanguageId
  languages: LanguageId[]
  results: number
  weak: { letter: string; accuracy: number; count: number }[]
  practice: Practice | null
  rev: string | null
}

/** Shaxsiy mashq: o'quvchining oxirgi natijalaridagi zaif harflardan tuziladi. Har "Qaytadan"da so'zlar yangilanadi */
export function WeakLettersPage() {
  const { t } = useTranslation()
  // Tanlanmagan bo'lsa server oxirgi mashq qilingan tilni oladi
  const [lang, setLang] = useState<LanguageId | null>(null)
  const { data, error, loading, reload } = useApi<Weak>(`/practice/weak${lang ? `?alphabet=${lang}` : ''}`)

  return (
    <>
      <PageHeader crumbs={[{ label: t('sidebar.dashboard'), to: '/panel' }, { label: t('practice.weak.crumb') }]} title={t('practice.weak.title')} lead={t('practice.weak.lead')} />
      <Container className="py-8 lg:py-10">
        {data && data.languages.length > 1 && (
          <div role="group" aria-label={t('practice.language')} className="mb-6 flex flex-wrap gap-2">
            {data.languages.map((l) => (
              <button
                key={l}
                type="button"
                aria-pressed={l === (lang ?? data.lang)}
                onClick={() => setLang(l)}
                className={cx('min-h-11 rounded-full px-4 text-sm font-semibold transition', l === (lang ?? data.lang) ? 'bg-brand-500 text-white' : 'bg-ink-800 text-ink-300 hover:text-ink-100')}
              >
                {t(`practice.languages.${l}`)}
              </button>
            ))}
          </div>
        )}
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
              {data.weak.length > 0 ? <WeakLetters items={data.weak} lang={LANGUAGES[data.lang].tag} className="mt-4" /> : <p className="mt-2 text-sm text-ink-300">{t(data.lang === 'uz-new' ? 'practice.weak.none' : 'practice.weak.noneOther')}</p>}
            </aside>
          </div>
        )}
      </Container>
    </>
  )
}
