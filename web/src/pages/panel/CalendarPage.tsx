import { useMemo, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../lib/auth'
import { useApi } from '../../lib/useApi'
import { addDaysKey, monthGrid, tashkentDayKey, timeHM, todayKey, weekDays } from '../../lib/dates'
import { EventModal } from '../../components/calendar/EventModal'
import { KIND_COLORS, kindTint, type CalData, type CalEvent, type Deadline } from '../../components/calendar/types'
import { PanelPageHeader } from '../../components/layout/PanelPageHeader'
import { Icon } from '../../components/icons/Icon'
import { formatDayKey } from '../../components/panel/format'
import { Button, Card, EmptyState, buttonClass, cx } from '../../components/ui'

type View = 'month' | 'week' | 'list'
type Item = { type: 'event'; key: string; day: string; at: string; ev: CalEvent } | { type: 'lab'; key: string; day: string; at: string; dl: Deadline }

const METRICS: Record<CalData['role'], string[]> = {
  student: ['xp'],
  teacher: ['enrollments'],
  admin: ['registrations', 'active', 'enrollments', 'labsPassed'],
}

const KINDS = ['live', 'consultation', 'deadline', 'announcement', 'event', 'lab'] as const

const itemColor = (it: Item) => (it.type === 'lab' ? KIND_COLORS.lab : KIND_COLORS[it.ev.kind])

export function CalendarPage() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const today = todayKey()
  const [view, setView] = useState<View>('month')
  const [cursor, setCursor] = useState(today) // tanlangan kun (oy/hafta shu kun atrofida)
  const [selected, setSelected] = useState(today)
  const [metric, setMetric] = useState<string | null>(null)
  const [modal, setModal] = useState<{ event: CalEvent | null } | null>(null)

  const [y, m] = cursor.split('-').map(Number)
  const grid = useMemo(() => monthGrid(y, m - 1), [y, m])
  const week = useMemo(() => weekDays(cursor), [cursor])
  const range = view === 'week' ? [week[0], week[6]] : [grid[0], grid[41]]
  const { data, reload } = useApi<CalData>(`/calendar?from=${range[0]}&to=${range[1]}&lang=${i18n.language}`)

  const role = data?.role ?? user?.role ?? 'student'
  const activeMetric = metric ?? METRICS[role][0]
  const canCreate = role === 'admin' || role === 'teacher'
  const lang = i18n.language
  const weekdays = t('calendar.weekdays', { returnObjects: true }) as string[]

  const byDay = useMemo(() => {
    const map: Record<string, Item[]> = {}
    for (const ev of data?.events ?? []) {
      // Ko'p kunlik tadbirlar har bir kunda ko'rinadi
      let d = tashkentDayKey(ev.startsAt)
      const last = ev.endsAt ? tashkentDayKey(ev.endsAt) : d
      for (let i = 0; d <= last && i < 62; i++, d = addDaysKey(d, 1)) (map[d] ??= []).push({ type: 'event', key: `e${ev.id}`, day: d, at: ev.startsAt, ev })
    }
    for (const dl of data?.deadlines ?? []) {
      const d = tashkentDayKey(dl.dueAt)
      ;(map[d] ??= []).push({ type: 'lab', key: `l${dl.labId}`, day: d, at: dl.dueAt, dl })
    }
    for (const k in map) map[k].sort((a, b) => a.at.localeCompare(b.at))
    return map
  }, [data])

  const maxMetric = useMemo(() => Math.max(1, ...Object.values(data?.daily ?? {}).map((d) => d[activeMetric] ?? 0)), [data, activeMetric])

  const shift = (dir: number) => {
    if (view === 'week') setCursor(addDaysKey(cursor, dir * 7))
    else {
      const d = new Date(Date.UTC(y, m - 1 + dir, 1))
      setCursor(d.toISOString().slice(0, 10))
    }
  }

  const title =
    view === 'week'
      ? `${week[0].slice(8)}.${week[0].slice(5, 7)} – ${week[6].slice(8)}.${week[6].slice(5, 7)}.${week[6].slice(0, 4)}`
      : `${(t('calendar.months', { returnObjects: true }) as string[])[m - 1]} ${y}`

  const chip = (it: Item, compact = false) => {
    const color = itemColor(it)
    const label = it.type === 'lab' ? it.dl.title : it.ev.title
    const done = it.type === 'lab' && it.dl.done
    const time = it.type === 'event' && !it.ev.allDay ? timeHM(it.ev.startsAt) : null
    return (
      <span
        key={it.key}
        className={cx('flex items-center gap-1.5 truncate rounded-md px-1.5 py-0.5 text-[11px] font-semibold', done && 'line-through opacity-60')}
        style={{ background: kindTint(color), color }}
        title={label}
      >
        <span className="size-1.5 shrink-0 rounded-full" style={{ background: color }} />
        {!compact && time && <span className="opacity-80 tabular-nums">{time}</span>}
        <span className="truncate">{label}</span>
      </span>
    )
  }

  /** Issiqlik xaritasi: tanlangan ko'rsatkich qiymatiga qarab binafsha fon */
  const heatStyle = (day: string): CSSProperties | undefined => {
    const v = data?.daily[day]?.[activeMetric] ?? 0
    return v ? { background: `color-mix(in srgb, var(--color-brand-400) ${Math.round(8 + 40 * (v / maxMetric))}%, transparent)` } : undefined
  }

  const dayItems = byDay[selected] ?? []
  const dayStats = data?.daily[selected] ?? {}
  const dayEnrollments = (data?.enrollments ?? []).filter((e) => e.day === selected)
  const listDays = grid.filter((d) => Number(d.slice(5, 7)) === m && (byDay[d]?.length ?? 0) > 0)

  const navBtn = 'grid size-9 place-items-center rounded-full border border-ink-100/12 bg-ink-900 text-ink-300 transition hover:border-brand-400 hover:text-brand-700'

  return (
    <section className="space-y-6 px-5 py-8 lg:px-10">
      <PanelPageHeader
        eyebrow={t('nav.calendar')}
        title={t('calendar.title')}
        subtitle={t('learnUi.calendar.subtitle')}
        actions={
          <>
            <a href="/api/calendar/export.ics" title={t('calendar.exportHint')} className={buttonClass({ variant: 'outline' })}>
              <Icon name="download" className="size-4" />
              {t('calendar.export')}
            </a>
            {canCreate && (
              <Button onClick={() => setModal({ event: null })}>
                <Icon name="plus" className="size-4" />
                {t('calendar.newEvent')}
              </Button>
            )}
          </>
        }
      />

      <Card padded={false} className="p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <button type="button" aria-label={t('calendar.prev')} onClick={() => shift(-1)} className={navBtn}>
              <Icon name="chevronLeft" className="size-4" />
            </button>
            <button type="button" aria-label={t('calendar.next')} onClick={() => shift(1)} className={navBtn}>
              <Icon name="chevronRight" className="size-4" />
            </button>
            <Button
              variant="outline"
              size="sm"
              className="ml-1"
              onClick={() => {
                setCursor(today)
                setSelected(today)
              }}
            >
              {t('calendar.today')}
            </Button>
          </div>
          <h2 className="text-lg font-bold text-ink-100" aria-live="polite">
            {title}
          </h2>
          <div role="group" aria-label={t('learnUi.calendar.viewLabel')} className="ml-auto flex rounded-full bg-ink-800 p-1">
            {(['month', 'week', 'list'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                aria-pressed={view === v}
                className={cx(
                  'rounded-full px-4 py-1.5 text-sm font-semibold transition',
                  view === v ? 'bg-ink-900 text-brand-700 shadow-card' : 'text-ink-500 hover:text-ink-100',
                )}
              >
                {t(`calendar.views.${v}`)}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-ink-100/8 pt-3 text-xs text-ink-300">
          <label className="flex items-center gap-2">
            <span className="inline-block size-3 rounded-sm bg-brand-400/50" aria-hidden="true" />
            {t('calendar.heat')}:
            {METRICS[role].length > 1 ? (
              <select
                value={activeMetric}
                onChange={(e) => setMetric(e.target.value)}
                className="rounded-lg border border-ink-100/12 bg-ink-900 px-2 py-1 text-ink-100 focus:border-brand-500 focus:outline-none"
              >
                {METRICS[role].map((k) => (
                  <option key={k} value={k}>
                    {t(`calendar.metrics.${k}`)}
                  </option>
                ))}
              </select>
            ) : (
              <b className="text-ink-100">{t(`calendar.metrics.${activeMetric}`)}</b>
            )}
          </label>
          <span className="hidden h-4 w-px bg-ink-100/10 sm:block" aria-hidden="true" />
          <ul aria-label={t('learnUi.calendar.legend')} className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {KINDS.map((k) => (
              <li key={k} className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full" style={{ background: KIND_COLORS[k] }} aria-hidden="true" />
                {t(`calendar.kinds.${k}`)}
              </li>
            ))}
          </ul>
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className={cx('min-w-0', !data && 'animate-pulse opacity-60')} aria-busy={!data}>
          {view === 'month' && (
            <Card padded={false} className="overflow-hidden">
              <div className="grid grid-cols-7 border-b border-ink-100/8 bg-ink-800/60 text-center text-xs font-semibold text-ink-500">
                {weekdays.map((w) => (
                  <div key={w} className="py-2.5">
                    {w}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7">
                {grid.map((d) => {
                  const items = byDay[d] ?? []
                  const inMonth = Number(d.slice(5, 7)) === m
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setSelected(d)}
                      style={heatStyle(d)}
                      aria-pressed={selected === d}
                      aria-label={formatDayKey(d, lang)}
                      className={cx(
                        'flex min-h-20 flex-col gap-1 border-t border-l border-ink-100/6 p-1.5 text-left transition first:border-l-0 hover:bg-ink-800 sm:min-h-28 [&:nth-child(7n+1)]:border-l-0 [&:nth-child(-n+7)]:border-t-0',
                        selected === d && 'ring-2 ring-brand-500 ring-inset',
                        !inMonth && 'opacity-40',
                      )}
                    >
                      <span className={cx('grid size-7 place-items-center rounded-full text-xs font-bold', d === today ? 'bg-brand-500 text-white' : 'text-ink-100')}>
                        {Number(d.slice(8))}
                      </span>
                      <span className="hidden flex-col gap-0.5 sm:flex">
                        {items.slice(0, 3).map((it) => chip(it, true))}
                        {items.length > 3 && <span className="px-1 text-[10px] font-semibold text-ink-500">{t('learnUi.calendar.more', { n: items.length - 3 })}</span>}
                      </span>
                      {items.length > 0 && (
                        <span className="flex gap-0.5 sm:hidden">
                          {items.slice(0, 4).map((it) => (
                            <span key={it.key} className="size-1.5 rounded-full" style={{ background: itemColor(it) }} />
                          ))}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </Card>
          )}

          {view === 'week' && (
            <div className="grid gap-3 md:grid-cols-7">
              {week.map((d, i) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setSelected(d)}
                  style={heatStyle(d)}
                  aria-pressed={selected === d}
                  aria-label={formatDayKey(d, lang)}
                  className={cx(
                    'flex min-h-40 flex-col gap-1.5 rounded-2xl border bg-ink-900 p-2.5 text-left shadow-card transition hover:border-brand-300',
                    selected === d ? 'border-brand-500 ring-1 ring-brand-500' : 'border-ink-100/8',
                  )}
                >
                  <span className="text-xs font-semibold text-ink-500">{weekdays[i]}</span>
                  <span className={cx('text-lg font-bold', d === today ? 'text-brand-600' : 'text-ink-100')}>{Number(d.slice(8))}</span>
                  {(byDay[d] ?? []).map((it) => chip(it))}
                </button>
              ))}
            </div>
          )}

          {view === 'list' &&
            (listDays.length === 0 ? (
              <EmptyState icon="calendar" title={t('calendar.noItems')} />
            ) : (
              <ol className="space-y-3">
                {listDays.map((d) => (
                  <li key={d}>
                    <Card padded={false} className={cx('p-4', selected === d && 'ring-2 ring-brand-500')}>
                      <button
                        type="button"
                        onClick={() => setSelected(d)}
                        className={cx('text-sm font-bold first-letter:uppercase hover:text-brand-700', d === today ? 'text-brand-600' : 'text-ink-100')}
                      >
                        {formatDayKey(d, lang)}
                      </button>
                      <div className="mt-2 flex flex-col gap-1.5">{byDay[d].map((it) => chip(it))}</div>
                    </Card>
                  </li>
                ))}
              </ol>
            ))}
        </div>

        <aside aria-labelledby="cal-day-title" className="xl:sticky xl:top-6 xl:self-start">
          <Card>
            <p className="text-xs font-bold tracking-[0.14em] text-brand-600 uppercase">{t('learnUi.calendar.selectedDay')}</p>
            <h3 id="cal-day-title" className="mt-1 text-lg font-bold text-ink-100 first-letter:uppercase">
              {formatDayKey(selected, lang)}
            </h3>

            {Object.keys(dayStats).length > 0 && (
              <div className="mt-5">
                <p className="text-xs font-semibold text-ink-500 uppercase">{t('calendar.dayStats')}</p>
                <dl className="mt-2 grid grid-cols-2 gap-2">
                  {Object.entries(dayStats).map(([k, v]) => (
                    <div key={k} className="flex flex-col-reverse rounded-2xl bg-ink-800 p-3">
                      <dt className="text-[11px] text-ink-500">{k === 'active' && role === 'student' ? t('calendar.wasActive') : t(`calendar.metrics.${k}`)}</dt>
                      <dd className="text-xl font-extrabold text-ink-100 tabular-nums">
                        {k === 'active' && role === 'student' ? <Icon name="checkCircle" className="size-6 text-emerald-700" /> : v}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {dayItems.length === 0 && dayEnrollments.length === 0 && Object.keys(dayStats).length === 0 && (
              <p className="mt-5 rounded-2xl bg-ink-800 px-4 py-5 text-center text-sm text-ink-500">{t('calendar.noItems')}</p>
            )}

            {dayItems.length > 0 && (
              <div className="mt-5">
                <p className="text-xs font-semibold text-ink-500 uppercase">{t('learnUi.calendar.events')}</p>
                <ul className="mt-2 space-y-3">
                  {dayItems.map((it) =>
                    it.type === 'event' ? (
                      <li key={it.key} className="rounded-2xl border-l-4 bg-ink-950 p-3.5 ring-1 ring-ink-100/6" style={{ borderLeftColor: KIND_COLORS[it.ev.kind] }}>
                        <p className="text-[11px] font-bold uppercase" style={{ color: KIND_COLORS[it.ev.kind] }}>
                          {t(`calendar.kinds.${it.ev.kind}`)} ·{' '}
                          {it.ev.allDay ? t('calendar.fields.allDay') : `${timeHM(it.ev.startsAt)}${it.ev.endsAt ? `–${timeHM(it.ev.endsAt)}` : ''}`}
                        </p>
                        <p className="mt-1 font-semibold text-ink-100">{it.ev.title}</p>
                        {it.ev.course && <p className="text-xs text-ink-500">{it.ev.course.title}</p>}
                        {it.ev.description && <p className="mt-1 text-sm text-ink-300">{it.ev.description}</p>}
                        {(it.ev.locationUrl || it.ev.canEdit) && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {it.ev.locationUrl && (
                              <a href={it.ev.locationUrl} target="_blank" rel="noreferrer" className={buttonClass({ variant: 'soft', size: 'sm' })}>
                                {t('calendar.join')}
                                <Icon name="external" className="size-3.5" />
                              </a>
                            )}
                            {it.ev.canEdit && (
                              <Button variant="ghost" size="sm" onClick={() => setModal({ event: it.ev })}>
                                <Icon name="edit" className="size-3.5" />
                                {t('admin.edit')}
                              </Button>
                            )}
                          </div>
                        )}
                      </li>
                    ) : (
                      <li key={it.key} className="rounded-2xl border-l-4 bg-ink-950 p-3.5 ring-1 ring-ink-100/6" style={{ borderLeftColor: KIND_COLORS.lab }}>
                        <p className="text-[11px] font-bold uppercase" style={{ color: KIND_COLORS.lab }}>
                          {t('calendar.kinds.lab')} · {timeHM(it.dl.dueAt)}
                        </p>
                        <p className="mt-1 font-semibold text-ink-100">{it.dl.title}</p>
                        <p className="text-xs text-ink-500">{it.dl.course.title}</p>
                        <div className="mt-3 text-sm">
                          {it.dl.done ? (
                            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                              <Icon name="checkCircle" className="size-4" />
                              {t('calendar.done')}
                            </span>
                          ) : (
                            <Link to={`/lab/${it.dl.labId}`} className={buttonClass({ variant: 'soft', size: 'sm' })}>
                              {t('calendar.open')}
                              <Icon name="arrowRight" className="size-3.5" />
                            </Link>
                          )}
                        </div>
                      </li>
                    ),
                  )}
                </ul>
              </div>
            )}

            {dayEnrollments.length > 0 && (
              <div className="mt-5">
                <p className="text-xs font-semibold text-ink-500 uppercase">
                  {t('calendar.newEnrollments')} ({dayEnrollments.length})
                </p>
                <ul className="mt-2 space-y-1.5">
                  {dayEnrollments.map((e, i) => (
                    <li key={i} className="flex items-center justify-between gap-3 rounded-xl bg-ink-800 px-3 py-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2 text-ink-100">
                        <Icon name="user" className="size-4 shrink-0 text-brand-600" />
                        <span className="truncate">{e.name}</span>
                      </span>
                      <span className="truncate text-xs text-ink-500">{e.course}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        </aside>
      </div>

      {modal && (
        <EventModal
          event={modal.event}
          defaultDay={selected}
          isAdmin={role === 'admin'}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null)
            reload()
          }}
        />
      )}
    </section>
  )
}
