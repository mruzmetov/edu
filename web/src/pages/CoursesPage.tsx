import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApi } from '../lib/useApi'
import { PageHero } from '../components/site/PageHero'
import { CourseCard, type CourseSummary } from '../components/site/CourseCard'
import { useFields } from '../lib/fields'
import { pickIcon } from '../lib/icons'

export function CoursesPage() {
  const { t, i18n } = useTranslation()
  const [params, setParams] = useSearchParams()
  const filter = params.get('soha') ?? ''
  const section = params.get('bolim') ?? ''
  const price = params.get('narx') ?? ''
  const { data, loading } = useApi<{ data: CourseSummary[] }>(`/courses?lang=${i18n.language}`)
  const fields = useFields() ?? []
  const all = data?.data ?? []
  const list = all.filter(
    (c) => (!filter || c.field?.slug === filter) && (!section || c.section?.slug === section) && (!price || (price === 'bepul' ? c.price === 0 : c.price > 0)),
  )
  const sections = fields.find((f) => f.slug === filter)?.sections.filter((s) => s.courseCount > 0) ?? []

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }
  const setField = (slug: string) => {
    const next = new URLSearchParams(params)
    if (slug) next.set('soha', slug)
    else next.delete('soha')
    next.delete('bolim')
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
            <button type="button" className={chip(!filter)} onClick={() => setField('')}>
              {t('course.filterAll')}
            </button>
            {fields.map((f) => {
              const Icon = pickIcon(f.slug, f.icon)
              return (
                <button key={f.slug} type="button" className={chip(filter === f.slug)} onClick={() => setField(f.slug)}>
                  <Icon className="size-4" aria-hidden="true" /> {f.name}
                </button>
              )
            })}
          </div>
          <div className="flex gap-2">
            {(['', 'bepul', 'pullik'] as const).map((p) => (
              <button key={p} type="button" className={chip(price === p)} onClick={() => set('narx', p)}>
                {p === '' ? t('course.filterAll') : p === 'bepul' ? t('course.free') : t('course.price')}
              </button>
            ))}
          </div>
        </div>

        {sections.length > 1 && (
          <div className="mt-4 flex flex-wrap gap-2 border-t border-ink-100/5 pt-4">
            <span className="self-center text-xs font-bold tracking-wide text-ink-500 uppercase">{t('fields.sections')}:</span>
            {sections.map((s) => (
              <button
                key={s.slug}
                type="button"
                onClick={() => set('bolim', section === s.slug ? '' : s.slug)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${section === s.slug ? 'bg-brand-500 text-white' : 'bg-lavender-100 text-ink-300 hover:text-ink-100'}`}
              >
                {s.name}
              </button>
            ))}
          </div>
        )}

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
