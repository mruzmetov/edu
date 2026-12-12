import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApi } from '../lib/useApi'
import { PageHero } from '../components/site/PageHero'
import { CourseCard, type CourseSummary } from '../components/site/CourseCard'
import { DIRECTIONS } from '../lib/directions'

export function CoursesPage() {
  const { t, i18n } = useTranslation()
  const [params, setParams] = useSearchParams()
  const filter = params.get('yonalish') ?? ''
  const price = params.get('narx') ?? ''
  const { data, loading } = useApi<{ data: CourseSummary[] }>(`/courses?lang=${i18n.language}`)
  const all = data?.data ?? []
  const list = all.filter((c) => (!filter || c.category === filter) && (!price || (price === 'bepul' ? c.price === 0 : c.price > 0)))
  const present = DIRECTIONS.filter((d) => !d.href && all.some((c) => c.category === d.slug))

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }
  const chip = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold transition ${active ? 'bg-brand-500 text-white shadow-md shadow-brand-500/25' : 'border border-ink-100/10 bg-ink-900 text-ink-300 hover:text-ink-100'}`

  return (
    <>
      <PageHero title={t('courses.title')} lead={t('courses.lead')} crumbs={[{ label: t('courses.title') }]} />
      <section className="mx-auto max-w-7xl px-5 py-12">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            <button type="button" className={chip(!filter)} onClick={() => set('yonalish', '')}>
              {t('course.filterAll')}
            </button>
            {present.map((d) => (
              <button key={d.slug} type="button" className={chip(filter === d.slug)} onClick={() => set('yonalish', d.slug)}>
                <d.icon className="size-4" aria-hidden="true" /> {t(`directions.${d.slug}`)}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            {(['', 'bepul', 'pullik'] as const).map((p) => (
              <button key={p} type="button" className={chip(price === p)} onClick={() => set('narx', p)}>
                {p === '' ? t('course.filterAll') : p === 'bepul' ? t('course.free') : t('course.price')}
              </button>
            ))}
          </div>
        </div>

        {loading && !data ? (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-80 animate-pulse rounded-3xl bg-ink-800" />
            ))}
          </div>
        ) : list.length ? (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((c) => (
              <CourseCard key={c.id} c={c} />
            ))}
          </div>
        ) : (
          <p className="mt-10 rounded-3xl border border-dashed border-ink-100/15 p-10 text-center text-ink-300">{t('courses.empty')}</p>
        )}
      </section>
    </>
  )
}
