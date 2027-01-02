import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Icon } from '../../components/icons/Icon'
import { PageHeader } from '../../components/layout/PageHeader'
import { CourseCard, CourseCardSkeleton, type CourseCardData } from '../../components/public/CourseCard'
import { CourseGroupCard } from '../../components/public/CourseGroupCard'
import { Button, Container, EmptyState, cx } from '../../components/ui'
import { catalogEntries } from '../../lib/courseGroups'
import { useApi } from '../../lib/useApi'
import { useCatalog, normCategory } from '../../lib/catalog'

const norm = (s: string) => s.trim().toLocaleLowerCase()
const chipCls = 'shrink-0 rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap transition'
const chipOn = 'bg-brand-500 text-white shadow-md shadow-brand-500/25'
const chipOff = 'border border-ink-700 bg-ink-900 text-ink-300 hover:border-brand-300 hover:text-brand-700'

export function CoursesPage() {
  const { t, i18n } = useTranslation()
  const { data, loading } = useApi<{ data: CourseCardData[] }>(`/courses?lang=${i18n.language}`)
  // Filtrlar faqat brauzerda: ?yonalish=<kategoriya> (header menyusidan) va ?q=<qidiruv>
  const [params, setParams] = useSearchParams()
  const direction = params.get('yonalish') ?? ''
  const query = params.get('q') ?? ''
  // Katalog (config/catalog.ts): bo'lim tanlansa, uning barcha yo'nalishlaridagi kurslar chiqadi
  const cat = useCatalog()
  const filter = cat.resolve(direction)
  const chipGroups = cat.all.filter((g) => g.href.startsWith('/kurslar'))

  const all = useMemo(() => data?.data ?? [], [data])
  const shown = all.filter((c) => {
    if (direction && !filter.matches.has(normCategory(c.category))) return false
    const q = norm(query)
    return !q || norm(c.title).includes(q) || norm(c.description ?? '').includes(q)
  })

  // Til bo'yicha alohida kurslar bitta karta: soni ham kartalar bo'yicha
  const entries = catalogEntries(shown)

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
        crumbs={[
          ...(direction ? [{ label: t('courses.title'), to: '/kurslar' }] : [{ label: t('courses.title') }]),
          ...(filter.group ? [filter.direction ? { label: filter.group.label, to: filter.group.href } : { label: filter.group.label }] : []),
          ...(filter.direction ? [{ label: filter.direction.label }] : []),
          ...(direction && !filter.group ? [{ label: direction }] : []),
        ]}
        eyebrow={filter.direction?.label ?? filter.group?.label ?? (direction || t('pub.courses.eyebrow'))}
        title={filter.group && !filter.direction ? filter.group.label : t('courses.title')}
        lead={filter.group && !filter.direction ? filter.group.text : t('courses.lead')}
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
              className="h-12 w-full rounded-full border border-ink-700 bg-ink-900 pr-5 pl-12 text-sm text-ink-100 shadow-card transition placeholder:text-ink-500 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 focus:outline-none"
            />
          </div>
          <div role="group" aria-label={t('pub.courses.filterLabel')} className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
            {[undefined, ...chipGroups].map((g) => {
              const active = g ? filter.group?.id === g.id : !direction
              return (
                <button
                  key={g?.id ?? 'all'}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setParam('yonalish', g?.value ?? '', false)}
                  className={cx(chipCls, active ? chipOn : chipOff)}
                >
                  {g?.label ?? t('pub.courses.all')}
                </button>
              )
            })}
          </div>
          {filter.group && filter.group.directions.length > 0 && (
            <div role="group" aria-label={filter.group.label} className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
              {[undefined, ...filter.group.directions].map((d) => {
                const active = d ? filter.direction?.id === d.id : !filter.direction
                return (
                  <button
                    key={d?.id ?? 'group'}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setParam('yonalish', d?.value ?? filter.group!.value, false)}
                    className={cx(chipCls, 'py-1.5 text-xs', active ? 'bg-brand-50 text-brand-700 ring-1 ring-brand-300' : chipOff)}
                  >
                    {d?.label ?? t('nav.allInGroup', { name: filter.group!.label })}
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
              {t('pub.courses.found', { count: entries.length })}
            </p>
            {entries.length > 0 ? (
              <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {entries.map((e) => (
                  <li key={e.key}>
                    {e.group ? <CourseGroupCard group={e.group} options={e.options} /> : <CourseCard course={e.course} />}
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
