import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { apiDelete, apiGet, apiPost, apiPut } from '../../lib/api'
import { isoToLocalInput, localInputToIso } from '../../lib/dates'
import { Button, Field, Input, Select, Textarea, Toggle, errorMessage } from '../../pages/admin/ui'
import type { CalEvent } from './types'
import { LuBell } from 'react-icons/lu'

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

  useEffect(() => {
    apiGet<{ data: { id: number; title: string }[] }>('/calendar/courses').then((r) => setCourses(r.data)).catch(() => {})
  }, [])

  async function save(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setErr(null)
    const body = {
      title: form.title,
      description: form.description,
      kind: form.kind,
      startsAt: localInputToIso(form.start),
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
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" role="dialog" aria-modal="true" onClick={onClose}>
      <form onSubmit={save} onClick={(e) => e.stopPropagation()} className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-3xl border border-ink-100/10 bg-ink-900 p-6">
        <h2 className="text-xl font-bold text-ink-100">{event ? t('calendar.editEvent') : t('calendar.newEvent')}</h2>
        <Field label={t('calendar.fields.title')}>
          <Input required autoFocus value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('calendar.fields.kind')}>
            <Select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as CalEvent['kind'] })}>
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {t(`calendar.kinds.${k}`)}
                </option>
              ))}
            </Select>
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
            <div />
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
        <Toggle checked={form.allDay} onChange={(v) => setForm({ ...form, allDay: v })} label={t('calendar.fields.allDay')} />
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('calendar.fields.start')}>
            <Input type="datetime-local" required value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} />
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
        <p className="flex items-center gap-1.5 text-xs text-ink-500">
          <LuBell className="size-4 shrink-0 text-brand-600" aria-hidden="true" /> {t('calendar.reminderNote')}
        </p>
        {err && <p className="text-sm text-red-600">{err}</p>}
        <div className="flex gap-2">
          <Button type="submit" disabled={busy}>
            {t('admin.save')}
          </Button>
          <Button variant="ghost" onClick={onClose}>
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
              {t('admin.delete')}
            </Button>
          )}
        </div>
      </form>
    </div>
  )
}
