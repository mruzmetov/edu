import { useEffect, useId, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { apiDelete, apiGet, apiPost, apiPut } from '../../lib/api'
import { isoToLocalInput, localInputToIso } from '../../lib/dates'
import { errorMessage } from '../../pages/admin/ui'
import { Button, ErrorNote, Field, Input, Select, Textarea, Toggle } from '../ui'
import { Icon } from '../icons/Icon'
import { KIND_COLORS } from './types'
import type { CalEvent } from './types'

interface Props {
  event: CalEvent | null
  defaultDay: string
  isAdmin: boolean
  onClose: () => void
  onSaved: () => void
}

const KINDS = ['live', 'consultation', 'deadline', 'announcement', 'event'] as const

export function EventModal({ event, defaultDay, isAdmin, onClose, onSaved }: Props) {
  const { t } = useTranslation()
  const [courses, setCourses] = useState<{ id: number; title: string }[]>([])
  const [form, setForm] = useState({
    title: event?.title ?? '',
    description: event?.description ?? '',
    kind: event?.kind ?? 'live',
    start: event ? isoToLocalInput(event.startsAt) : `${defaultDay}T10:00`,
    end: event ? isoToLocalInput(event.endsAt) : '',
    allDay: event?.allDay ?? false,
    locationUrl: event?.locationUrl ?? '',
    audience: event?.audience ?? (isAdmin ? 'all' : 'course'),
    courseId: event?.course?.id ? String(event.course.id) : '',
  })
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // Boshlanish vaqti o'tib ketgan: birinchi bosishda ogohlantiriladi, ikkinchisida saqlanadi
  const [pastAsk, setPastAsk] = useState(false)

  const titleId = useId()

  // Escape bilan yopish
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    apiGet<{ data: { id: number; title: string }[] }>('/calendar/courses').then((r) => setCourses(r.data)).catch(() => {})
  }, [])

  async function save(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    const startIso = localInputToIso(form.start)
    // Kun bo'yi tadbir bugungi kun bo'lsa o'tgan hisoblanmaydi
    const pastLimit = form.allDay ? Date.now() - 86_400_000 : Date.now()
    // Mavjud tadbirning vaqti o'zgarmagan bo'lsa (masalan, nomi tuzatilyapti) so'ralmaydi
    const sameStart = !!event && !!startIso && Date.parse(startIso) === Date.parse(event.startsAt)
    if (!pastAsk && !sameStart && startIso && Date.parse(startIso) < pastLimit) {
      setPastAsk(true)
      return
    }
    setBusy(true)
    const body = {
      title: form.title,
      description: form.description,
      kind: form.kind,
      startsAt: startIso,
      endsAt: form.allDay ? null : localInputToIso(form.end),
      allDay: form.allDay,
      locationUrl: form.locationUrl,
      audience: isAdmin ? form.audience : 'course',
      courseId: form.courseId ? Number(form.courseId) : null,
    }
    try {
      if (event) await apiPut(`/calendar/events/${event.id}`, body)
      else await apiPost('/calendar/events', body)
      onSaved()
    } catch (x) {
      setErr(errorMessage(x))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-scrim/45 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby={titleId} onClick={onClose}>
      <form onSubmit={save} onClick={(e) => e.stopPropagation()} className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-ink-100/8 bg-ink-900 shadow-pop">
        <div className="flex items-center gap-3 border-b border-ink-100/8 px-6 py-4">
          <span className="grid size-10 place-items-center rounded-2xl bg-brand-50 text-brand-600">
            <Icon name={event ? 'edit' : 'calendar'} className="size-5" />
          </span>
          <h2 id={titleId} className="mr-auto text-lg font-bold text-ink-100">
            {event ? t('calendar.editEvent') : t('calendar.newEvent')}
          </h2>
          <button type="button" onClick={onClose} aria-label={t('learnUi.calendar.close')} className="grid size-9 place-items-center rounded-full text-ink-500 hover:bg-ink-800 hover:text-ink-100">
            <Icon name="close" className="size-5" />
          </button>
        </div>

        <div className="space-y-4 px-6 py-5">
          <Field label={t('calendar.fields.title')}>
            <Input required autoFocus value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('calendar.fields.kind')}>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-3.5 my-auto size-2.5 rounded-full" style={{ background: KIND_COLORS[form.kind] }} aria-hidden="true" />
                <Select className="pl-8" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as CalEvent['kind'] })}>
                  {KINDS.map((k) => (
                    <option key={k} value={k}>
                      {t(`calendar.kinds.${k}`)}
                    </option>
                  ))}
                </Select>
              </div>
            </Field>
            {isAdmin ? (
              <Field label={t('calendar.fields.audience')}>
                <Select value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })}>
                  {(['all', 'students', 'teachers', 'course'] as const).map((a) => (
                    <option key={a} value={a}>
                      {t(`calendar.audiences.${a}`)}
                    </option>
                  ))}
                </Select>
              </Field>
            ) : (
              <div className="hidden sm:block" />
            )}
          </div>
          {(form.audience === 'course' || !isAdmin) && (
            <Field label={t('calendar.fields.course')}>
              <Select required value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })}>
                <option value="">—</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <div className="rounded-2xl bg-ink-800 px-4 py-3">
            <Toggle checked={form.allDay} onChange={(v) => setForm({ ...form, allDay: v })} label={t('calendar.fields.allDay')} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('calendar.fields.start')}>
              <Input type="datetime-local" required value={form.start} onChange={(e) => {
                  setForm({ ...form, start: e.target.value })
                  setPastAsk(false)
                }}
              />
            </Field>
            {!form.allDay && (
              <Field label={t('calendar.fields.end')}>
                <Input type="datetime-local" value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} />
              </Field>
            )}
          </div>
          <Field label={t('calendar.fields.location')}>
            <Input value={form.locationUrl} onChange={(e) => setForm({ ...form, locationUrl: e.target.value })} placeholder="https://meet.google.com/..." />
          </Field>
          <Field label={t('calendar.fields.description')}>
            <Textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>
          <p className="flex items-start gap-2 rounded-2xl bg-sand-300/30 px-4 py-3 text-xs text-sand-700">
            <Icon name="bell" className="size-4 shrink-0" />
            {t('calendar.reminderNote')}
          </p>
          {pastAsk && (
            <p role="alert" className="flex items-start gap-2 rounded-2xl border border-rose-500/30 bg-rose-300/20 px-4 py-3 text-sm text-ink-100">
              <Icon name="clock" className="mt-0.5 size-4 shrink-0 text-rose-700" />
              {t('calendar.pastWarning')}
            </p>
          )}
          {err && <ErrorNote>{err}</ErrorNote>}
        </div>

        <div className="flex flex-wrap gap-2 border-t border-ink-100/8 px-6 py-4">
          <Button type="submit" disabled={busy}>
            <Icon name="check" className="size-4" />
            {pastAsk ? t('calendar.pastConfirm') : t('admin.save')}
          </Button>
          <Button variant="outline" onClick={onClose}>
            {t('admin.cancel')}
          </Button>
          {event && (
            <Button
              variant="danger"
              className="ml-auto"
              onClick={async () => {
                if (!window.confirm(t('admin.confirmDelete'))) return
                await apiDelete(`/calendar/events/${event.id}`)
                onSaved()
              }}
            >
              <Icon name="trash" className="size-4" />
              {t('admin.delete')}
            </Button>
          )}
        </div>
      </form>
    </div>
  )
}
