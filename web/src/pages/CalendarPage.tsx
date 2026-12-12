import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../lib/auth'
import { useApi } from '../lib/useApi'
import { addDaysKey, monthGrid, tashkentDayKey, timeHM, todayKey, weekDays } from '../lib/dates'
import { EventModal } from '../components/calendar/EventModal'
import { KIND_COLORS, type CalData, type CalEvent, type Deadline } from '../components/calendar/types'
import { LuArrowRight, LuCircleCheck, LuPencil, LuPlus, LuVideo } from 'react-icons/lu'

type View = 'month' | 'week' | 'list'
type Item = { type: 'event'; key: string; day: string; at: string; ev: CalEvent } | { type: 'lab'; key: string; day: string; at: string; dl: Deadline }

const METRICS: Record<CalData['role'], string[]> = {
  student: ['xp'],
  teacher: ['enrollments'],
  admin: ['registrations', 'active', 'enrollments', 'labsPassed'],
}

export function CalendarPage() {
  const { t } = useTranslation()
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
  const { data, reload } = useApi<CalData>(`/calendar?from=${range[0]}&to=${range[1]}`)

  const role = data?.role ?? user?.role ?? 'student'
  const activeMetric = metric ?? METRICS[role][0]
  const canCreate = role === 'admin' || role === 'teacher'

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
    const color = it.type === 'lab' ? KIND_COLORS.lab : KIND_COLORS[it.ev.kind]
    const label = it.type === 'lab' ? it.dl.title : it.ev.title
    const done = it.type === 'lab' && it.dl.done
    const time = it.type === 'event' && !it.ev.allDay ? timeHM(it.ev.startsAt) : null
    return (
      <span
        key={it.key}
        className={`flex items-center gap-1.5 truncate rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${done ? 'line-through opacity-60' : ''}`}
        style={{ background: `${color}26`, color }}
        title={label}
      >
        <span className="size-1.5 shrink-0 rounded-full" style={{ background: color }} />
        {!compact && time && <span className="opacity-80">{time}</span>}
        <span className="truncate">{label}</span>
      </span>
    )
  }

  const heatStyle = (day: string) => {
    const v = data?.daily[day]?.[activeMetric] ?? 0
    return v ? { background: `rgba(201, 78, 10, ${0.08 + 0.4 * (v / maxMetric)})` } : undefined
  }

  const dayItems = byDay[selected] ?? []
  const dayStats = data?.daily[selected] ?? {}
  const dayEnrollments = (data?.enrollments ?? []).filter((e) => e.day === selected)

  return (
    <section className="px-5 py-8 lg:px-10">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-3xl font-extrabold text-ink-100">{t('calendar.title')}</h1>
        <a href="/api/calendar/export.ics" title={t('calendar.exportHint')} className="rounded-full border border-ink-100/15 px-4 py-2 text-sm font-semibold text-ink-100 hover:border-brand-400">
          ⬇ {t('calendar.export')}
        </a>
        {canCreate && (
          <button type="button" onClick={() => setModal({ event: null })} className="rounded-full bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-400">
            <LuPlus className="inline-block size-4 align-[-0.2em]" aria-hidden="true" /> {t('calendar.newEvent')}
          </button>
        )}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1">
          <button type="button" aria-label={t('calendar.prev')} onClick={() => shift(-1)} className="grid size-9 place-items-center rounded-full border border-ink-100/15 text-ink-100 hover:border-brand-400">
            ‹
          </button>
          <button type="button" aria-label={t('calendar.next')} onClick={() => shift(1)} className="grid size-9 place-items-center rounded-full border border-ink-100/15 text-ink-100 hover:border-brand-400">
            ›
          </button>
          <button
            type="button"
            onClick={() => {
              setCursor(today)
              setSelected(today)
            }}
            className="ml-1 rounded-full border border-ink-100/15 px-3 py-1.5 text-sm text-ink-100 hover:border-brand-400"
          >
            {t('calendar.today')}
          </button>
        </div>
        <h2 className="text-lg font-bold text-ink-100">{title}</h2>
        <div className="ml-auto flex rounded-full border border-ink-100/10 p-1">
          {(['month', 'week', 'list'] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              aria-pressed={view === v}
              className={`rounded-full px-3 py-1 text-sm font-semibold ${view === v ? 'bg-brand-500 text-white' : 'text-ink-300 hover:text-ink-100'}`}
            >
              {t(`calendar.views.${v}`)}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-ink-300">
        <label className="flex items-center gap-2">
          <span className="inline-block size-3 rounded-sm bg-brand-500/60" />
          {t('calendar.heat')}:
          {METRICS[role].length > 1 ? (
            <select value={activeMetric} onChange={(e) => setMetric(e.target.value)} className="rounded-md border border-ink-100/10 bg-ink-900 px-2 py-1 text-ink-100">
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
        {(['live', 'consultation', 'deadline', 'announcement', 'event', 'lab'] as const).map((k) => (
          <span key={k} className="flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ background: KIND_COLORS[k] }} />
            {t(`calendar.kinds.${k}`)}
          </span>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className={data ? '' : 'animate-pulse opacity-60'}>
          {view === 'month' && (
            <div className="overflow-hidden rounded-2xl border border-ink-100/10">
              <div className="grid grid-cols-7 bg-ink-900 text-center text-xs font-semibold text-ink-500">
                {(t('calendar.weekdays', { returnObjects: true }) as string[]).map((w) => (
                  <div key={w} className="py-2">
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
                      aria-label={d}
                      className={`flex min-h-24 flex-col gap-1 border-t border-l border-ink-100/5 p-1.5 text-left transition first:border-l-0 hover:bg-ink-100/5 sm:min-h-28 ${
                        selected === d ? 'ring-2 ring-brand-400 ring-inset' : ''
                      } ${inMonth ? '' : 'opacity-40'}`}
                    >
                      <span
                        className={`grid size-6 place-items-center rounded-full text-xs font-bold ${d === today ? 'bg-brand-500 text-white' : 'text-ink-100'}`}
                      >
                        {Number(d.slice(8))}
                      </span>
                      <span className="hidden flex-col gap-0.5 sm:flex">
                        {items.slice(0, 3).map((it) => chip(it, true))}
                        {items.length > 3 && <span className="text-[10px] text-ink-500">+{items.length - 3}</span>}
                      </span>
                      {items.length > 0 && (
                        <span className="flex gap-0.5 sm:hidden">
                          {items.slice(0, 4).map((it) => (
                            <span key={it.key} className="size-1.5 rounded-full" style={{ background: it.type === 'lab' ? KIND_COLORS.lab : KIND_COLORS[it.ev.kind] }} />
                          ))}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {view === 'week' && (
            <div className="grid gap-2 md:grid-cols-7">
              {week.map((d, i) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setSelected(d)}
                  style={heatStyle(d)}
                  className={`flex min-h-40 flex-col gap-1.5 rounded-2xl border p-2.5 text-left ${selected === d ? 'border-brand-400' : 'border-ink-100/10'} bg-ink-900/60`}
                >
                  <span className="text-xs text-ink-500">{(t('calendar.weekdays', { returnObjects: true }) as string[])[i]}</span>
                  <span className={`text-lg font-bold ${d === today ? 'text-brand-600' : 'text-ink-100'}`}>{Number(d.slice(8))}</span>
                  {(byDay[d] ?? []).map((it) => chip(it))}
                </button>
              ))}
            </div>
          )}

          {view === 'list' && (
            <ol className="space-y-4">
              {grid
                .filter((d) => Number(d.slice(5, 7)) === m && (byDay[d]?.length ?? 0) > 0)
                .map((d) => (
                  <li key={d} className="rounded-2xl border border-ink-100/10 bg-ink-900 p-4">
                    <button type="button" onClick={() => setSelected(d)} className={`text-sm font-bold ${d === today ? 'text-brand-600' : 'text-ink-100'}`}>
                      {d.split('-').reverse().join('.')}
                    </button>
                    <div className="mt-2 flex flex-col gap-1.5">{byDay[d].map((it) => chip(it))}</div>
                  </li>
                ))}
              {grid.every((d) => Number(d.slice(5, 7)) !== m || !(byDay[d]?.length)) && <p className="text-ink-500">{t('calendar.noItems')}</p>}
            </ol>
          )}
        </div>

        <aside className="space-y-4 rounded-2xl border border-ink-100/10 bg-ink-900 p-5 lg:sticky lg:top-20 lg:self-start">
          <h3 className="text-lg font-bold text-ink-100">{selected.split('-').reverse().join('.')}</h3>

          {Object.keys(dayStats).length > 0 && (
            <div>
              <p className="text-xs font-semibold text-ink-500 uppercase">{t('calendar.dayStats')}</p>
              <dl className="mt-2 grid grid-cols-2 gap-2">
                {Object.entries(dayStats).map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-ink-950 p-3">
                    <dd className="text-xl font-extrabold text-ink-100">{k === 'active' && role === 'student' ? <LuCircleCheck className="size-6 text-emerald-600" aria-label="✓" /> : v}</dd>
                    <dt className="text-[11px] text-ink-500">{k === 'active' && role === 'student' ? t('calendar.wasActive') : t(`calendar.metrics.${k}`)}</dt>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {dayItems.length === 0 && dayEnrollments.length === 0 && Object.keys(dayStats).length === 0 && <p className="text-sm text-ink-500">{t('calendar.noItems')}</p>}

          <ul className="space-y-3">
            {dayItems.map((it) =>
              it.type === 'event' ? (
                <li key={it.key} className="rounded-xl border-l-4 bg-ink-950 p-3" style={{ borderColor: KIND_COLORS[it.ev.kind] }}>
                  <p className="text-[11px] font-bold uppercase" style={{ color: KIND_COLORS[it.ev.kind] }}>
                    {t(`calendar.kinds.${it.ev.kind}`)} · {it.ev.allDay ? t('calendar.fields.allDay') : `${timeHM(it.ev.startsAt)}${it.ev.endsAt ? `–${timeHM(it.ev.endsAt)}` : ''}`}
                  </p>
                  <p className="mt-1 font-semibold text-ink-100">{it.ev.title}</p>
                  {it.ev.course && <p className="text-xs text-ink-500">{it.ev.course.title}</p>}
                  {it.ev.description && <p className="mt-1 text-sm text-ink-300">{it.ev.description}</p>}
                  <div className="mt-2 flex gap-3 text-sm">
                    {it.ev.locationUrl && (
                      <a href={it.ev.locationUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-brand-600 hover:underline">
                        <LuVideo className="size-4" aria-hidden="true" /> {t('calendar.join')}
                      </a>
                    )}
                    {it.ev.canEdit && (
                      <button type="button" onClick={() => setModal({ event: it.ev })} className="inline-flex items-center gap-1 text-ink-300 hover:text-ink-100">
                        <LuPencil className="size-3.5" aria-hidden="true" /> {t('admin.edit')}
                      </button>
                    )}
                  </div>
                </li>
              ) : (
                <li key={it.key} className="rounded-xl border-l-4 bg-ink-950 p-3" style={{ borderColor: KIND_COLORS.lab }}>
                  <p className="text-[11px] font-bold uppercase" style={{ color: KIND_COLORS.lab }}>
                    {t('calendar.kinds.lab')} · {timeHM(it.dl.dueAt)}
                  </p>
                  <p className="mt-1 font-semibold text-ink-100">{it.dl.title}</p>
                  <p className="text-xs text-ink-500">{it.dl.course.title}</p>
                  <div className="mt-2 text-sm">
                    {it.dl.done ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                        <LuCircleCheck className="size-4" aria-hidden="true" /> {t('calendar.done')}
                      </span>
                    ) : (
                      <Link to={`/lab/${it.dl.labId}`} className="inline-flex items-center gap-1 font-semibold text-brand-600 hover:underline">
                        {t('calendar.open')} <LuArrowRight className="size-4" aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                </li>
              ),
            )}
          </ul>

          {dayEnrollments.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-ink-500 uppercase">
                {t('calendar.newEnrollments')} ({dayEnrollments.length})
              </p>
              <ul className="mt-2 space-y-1.5">
                {dayEnrollments.map((e, i) => (
                  <li key={i} className="flex justify-between gap-2 rounded-lg bg-ink-950 px-3 py-2 text-sm">
                    <span className="text-ink-100">{e.name}</span>
                    <span className="truncate text-xs text-ink-500">{e.course}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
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
