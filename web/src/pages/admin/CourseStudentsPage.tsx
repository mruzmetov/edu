import { useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApi } from '../../lib/useApi'
import { PanelPageHeader } from '../../components/layout/PanelPageHeader'
import { Avatar, Badge, ButtonLink, EmptyState, ErrorNote, cx } from '../../components/ui'
import { Icon, type IconName } from '../../components/icons/Icon'
import { FilterChips, ListSkeleton, SearchField, TableCard, Toolbar, errorMessage, formatDate, norm, tdCls, thCls, theadCls, trCls, useCountLabel } from './ui'
import { useScope } from './scope'

interface StudentRow {
  id: number
  first_name: string
  last_name: string | null
  username: string | null
  photo_v: string | null
  enrolled_at: string
  /** Kamida bitta qismini (video, slayd yoki test) boshlagan darslar soni */
  started: number
  /** Testidan o'tgan darslar soni */
  passed: number
  /** Eng yaxshi natijalar o'rtachasi, foizda */
  avg_score: number | null
  last_at: string | null
  has_cert: boolean
}

interface Activity {
  course: { id: number; slug: string; title_uz: string; title_ru: string | null; is_published: number; labs: number; tests: number }
  data: StudentRow[]
}

type Filter = 'all' | 'active' | 'idle' | 'done'

/** Bazadagi "YYYY-MM-DD HH:MM:SS" (UTC) yoki ISO vaqt -> ms */
const stamp = (v: string | null) => (v ? Date.parse(/[TZ]/.test(v) ? v : `${v.replace(' ', 'T')}Z`) : NaN)
const WEEK = 7 * 86_400_000

function Tile({ icon, label, value }: { icon: IconName; label: string; value: string | number }) {
  return (
    <div className="flex items-center gap-3 rounded-3xl border border-ink-100/8 bg-ink-900 p-4 shadow-card">
      <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600">
        <Icon name={icon} className="size-5" />
      </span>
      <div className="min-w-0">
        <p className="text-xl leading-tight font-extrabold text-ink-100 tabular-nums">{value}</p>
        <p className="truncate text-xs text-ink-500">{label}</p>
      </div>
    </div>
  )
}

/** "3 / 8" va ingichka chiziq */
function Ratio({ done, total, label }: { done: number; total: number; label: string }) {
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0
  return (
    <div className="min-w-[7rem]" role="img" aria-label={`${label}: ${done} / ${total}`}>
      <p className="font-semibold text-ink-100 tabular-nums">
        {done} <span className="font-normal text-ink-500">/ {total}</span>
      </p>
      <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-ink-800" aria-hidden="true">
        <span className={cx('block h-full rounded-full', pct === 100 ? 'bg-emerald-500' : 'bg-brand-500')} style={{ width: `${pct}%` }} />
      </span>
    </div>
  )
}

/** Kurs o'quvchilari faolligi: kim qancha darsni boshlagan, testlardan o'tgan, o'rtacha balli va oxirgi faolligi */
export function CourseStudentsPage() {
  const { id } = useParams()
  const { t, i18n } = useTranslation()
  const scope = useScope()
  // Bitta yo'l: o'qituvchi faqat o'z kursini, admin istalgan kursni ko'radi (server tekshiradi)
  const { data, error, loading } = useApi<Activity>(`/teach/courses/${id}/students`)
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const countLabel = useCountLabel()

  const rows = useMemo(() => data?.data ?? [], [data])
  const course = data?.course
  const tests = course?.tests ?? 0
  const labs = course?.labs ?? 0
  const now = Date.now()
  const isActive = (r: StudentRow) => now - stamp(r.last_at) < WEEK
  const isDone = (r: StudentRow) => r.has_cert || (tests > 0 && r.passed >= tests)
  const counts = {
    active: rows.filter(isActive).length,
    idle: rows.filter((r) => !r.last_at).length,
    done: rows.filter(isDone).length,
  }
  const scored = rows.filter((r) => r.avg_score !== null)
  const avg = scored.length ? Math.round(scored.reduce((s, r) => s + (r.avg_score ?? 0), 0) / scored.length) : null

  const shown = useMemo(() => {
    const needle = norm(q)
    return rows.filter(
      (r) =>
        (filter === 'all' || (filter === 'active' ? isActive(r) : filter === 'idle' ? !r.last_at : isDone(r))) &&
        (!needle || norm(`${r.first_name} ${r.last_name ?? ''}`).includes(needle) || norm(r.username).includes(needle)),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, q, filter, tests])

  const title = course ? ((i18n.language.startsWith('ru') && course.title_ru) || course.title_uz) : t('adminUi.students.title')

  return (
    <div className="space-y-6">
      <PanelPageHeader
        eyebrow={t('adminUi.students.title')}
        title={title}
        subtitle={course ? t('adminUi.students.subtitle', { labs, tests }) : undefined}
        actions={
          <ButtonLink to={`${scope.base}/kurslar`} variant="outline" size="sm">
            <Icon name="chevronLeft" className="size-4" />
            {t('adminUi.students.back')}
          </ButtonLink>
        }
      />

      {error != null && <ErrorNote>{errorMessage(error)}</ErrorNote>}

      {loading && !data ? (
        <ListSkeleton />
      ) : !data ? null : rows.length === 0 ? (
        <EmptyState icon="users" title={t('adminUi.students.emptyTitle')} text={course?.is_published ? t('adminUi.students.emptyText') : t('adminUi.students.emptyDraft')} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile icon="users" label={t('adminUi.students.tiles.total')} value={rows.length} />
            <Tile icon="bolt" label={t('adminUi.students.tiles.active')} value={counts.active} />
            <Tile icon="award" label={t('adminUi.students.tiles.done')} value={counts.done} />
            <Tile icon="target" label={t('adminUi.students.tiles.avg')} value={avg === null ? '—' : `${avg}%`} />
          </div>

          <Toolbar>
            <SearchField value={q} onChange={setQ} placeholder={t('adminUi.students.search')} label={t('adminUi.students.search')} />
            <FilterChips
              label={t('adminUi.common.filterLabel')}
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: t('adminUi.common.all'), count: rows.length },
                { value: 'active', label: t('adminUi.students.filters.active'), count: counts.active },
                { value: 'idle', label: t('adminUi.students.filters.idle'), count: counts.idle },
                { value: 'done', label: t('adminUi.students.filters.done'), count: counts.done },
              ]}
            />
          </Toolbar>

          {shown.length === 0 ? (
            <EmptyState icon="search" title={t('adminUi.common.noResults')} text={t('adminUi.common.noResultsText')} />
          ) : (
            <TableCard footer={countLabel(shown.length, rows.length)}>
              <table className="w-full min-w-[760px] text-sm">
                <thead className={theadCls}>
                  <tr>
                    <th scope="col" className={thCls}>
                      {t('adminUi.students.colStudent')}
                    </th>
                    <th scope="col" className={thCls}>
                      {t('adminUi.students.colLessons')}
                    </th>
                    <th scope="col" className={thCls}>
                      {t('adminUi.students.colTests')}
                    </th>
                    <th scope="col" className={thCls}>
                      {t('adminUi.students.colScore')}
                    </th>
                    <th scope="col" className={thCls}>
                      {t('adminUi.students.colLast')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100/6">
                  {shown.map((r) => {
                    const name = `${r.first_name} ${r.last_name ?? ''}`.trim()
                    return (
                      <tr key={r.id} className={trCls}>
                        <td className={tdCls}>
                          <div className="flex items-center gap-3">
                            <Avatar name={r.first_name} src={r.photo_v ? `/api/avatar/${r.id}?v=${encodeURIComponent(r.photo_v)}` : null} className="size-10 text-sm" />
                            <div className="min-w-0">
                              <p className="flex items-center gap-2 font-semibold text-ink-100">
                                <span className="truncate">{name}</span>
                                {r.has_cert && (
                                  <Badge tone="success" className="normal-case tracking-normal">
                                    <Icon name="award" className="size-3.5" />
                                    {t('adminUi.students.cert')}
                                  </Badge>
                                )}
                              </p>
                              <p className="truncate text-xs text-ink-500">
                                {r.username && <>@{r.username} · </>}
                                {t('adminUi.students.enrolled', { date: formatDate(r.enrolled_at, false) })}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className={tdCls}>
                          <Ratio done={r.started} total={labs} label={t('adminUi.students.colLessons')} />
                        </td>
                        <td className={tdCls}>{tests > 0 ? <Ratio done={r.passed} total={tests} label={t('adminUi.students.colTests')} /> : <span className="text-ink-500">—</span>}</td>
                        <td className={cx(tdCls, 'font-bold tabular-nums', r.avg_score === null ? 'text-ink-500' : 'text-ink-100')}>{r.avg_score === null ? '—' : `${r.avg_score}%`}</td>
                        <td className={cx(tdCls, 'whitespace-nowrap', r.last_at ? 'text-ink-300' : 'text-ink-500')}>{r.last_at ? formatDate(r.last_at) : t('adminUi.students.notStarted')}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </TableCard>
          )}
        </>
      )}
    </div>
  )
}
