import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Icon } from '../../components/icons/Icon'
import { PageHeader } from '../../components/layout/PageHeader'
import { CourseCard, CourseCardSkeleton, type CourseCardData } from '../../components/public/CourseCard'
import { Button, Container, EmptyState, cx } from '../../components/ui'
import { useApi } from '../../lib/useApi'
import { useDirectionLinks } from '../../lib/directions'

const norm = (s: string) => s.trim().toLocaleLowerCase()

export function CoursesPage() {
  const { t, i18n } = useTranslation()
  const { data, loading } = useApi<{ data: CourseCardData[] }>(`/courses?lang=${i18n.language}`)
  // Filtrlar faqat brauzerda: ?yonalish=<kategoriya> (header menyusidan) va ?q=<qidiruv>
  const [params, setParams] = useSearchParams()
  const direction = params.get('yonalish') ?? ''
  const query = params.get('q') ?? ''
  // URL va bazada kategoriya o'zbekcha; ko'rsatishda joriy tildagi nom ishlatiladi
  const links = useDirectionLinks()
  const labelOf = (v: string) => links.find((l) => norm(l.key) === norm(v))?.label ?? v

  const all = useMemo(() => data?.data ?? [], [data])
  const categories = useMemo(() => {
    const seen = new Map<string, string>()
    for (const c of all) if (!seen.has(norm(c.category))) seen.set(norm(c.category), c.category)
    if (direction && !seen.has(norm(direction))) seen.set(norm(direction), direction)
    return [...seen.values()]
  }, [all, direction])

  const shown = all.filter((c) => {
    if (direction && norm(c.category) !== norm(direction)) return false
    const q = norm(query)
    return !q || norm(c.title).includes(q) || norm(c.description ?? '').includes(q)
  })

  const setParam = (key: 'yonalish' | 'q', value: string, replace: boolean) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace })
  }
  const reset = () => setParams(new URLSearchParams(), { replace: false })
  const filtered = !!direction || !!query.trim()

  return (
    <>
      <PageHeader
        crumbs={direction ? [{ label: t('courses.title'), to: '/kurslar' }, { label: labelOf(direction) }] : [{ label: t('courses.title') }]}
        eyebrow={direction ? labelOf(direction) : t('pub.courses.eyebrow')}
        title={t('courses.title')}
        lead={t('courses.lead')}
      >
        <div className="mt-8 flex flex-col gap-4">
          <div className="relative max-w-xl">
            <label htmlFor="course-search" className="sr-only">
              {t('pub.courses.searchLabel')}
            </label>
            <Icon name="search" className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink-500" />
            <input
              id="course-search"
              type="search"
              value={query}
              onChange={(e) => setParam('q', e.target.value, true)}
              placeholder={t('pub.courses.searchPlaceholder')}
              className="h-12 w-full rounded-full border border-ink-100/12 bg-ink-900 pr-5 pl-12 text-sm text-ink-100 shadow-card transition placeholder:text-ink-500 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 focus:outline-none"
            />
          </div>
          {categories.length > 0 && (
            <div role="group" aria-label={t('pub.courses.filterLabel')} className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
              {['', ...categories].map((c) => {
                const active = c ? norm(c) === norm(direction) : !direction
                return (
                  <button
                    key={c || 'all'}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setParam('yonalish', c, false)}
                    className={cx(
                      'shrink-0 rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap transition',
                      active ? 'bg-brand-500 text-white shadow-md shadow-brand-500/25' : 'border border-ink-100/10 bg-ink-900 text-ink-300 hover:border-brand-300 hover:text-brand-700',
                    )}
                  >
                    {c ? labelOf(c) : t('pub.courses.all')}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </PageHeader>

      <Container className="py-12">
        {loading && !data ? (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <li key={i}>
                <CourseCardSkeleton />
              </li>
            ))}
          </ul>
        ) : all.length === 0 ? (
          <EmptyState icon="book" title={t('courses.empty')} />
        ) : (
          <>
            <p className="mb-5 text-sm font-semibold text-ink-500" aria-live="polite">
              {t('pub.courses.found', { count: shown.length })}
            </p>
            {shown.length > 0 ? (
              <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {shown.map((c) => (
                  <li key={c.id}>
                    <CourseCard course={c} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                icon="search"
                title={t('pub.courses.noMatchTitle')}
                text={t('pub.courses.noMatchText')}
                action={
                  filtered && (
                    <Button variant="outline" onClick={reset}>
                      {t('pub.courses.reset')}
                    </Button>
                  )
                }
              />
            )}
          </>
        )}
      </Container>
    </>
  )
}
