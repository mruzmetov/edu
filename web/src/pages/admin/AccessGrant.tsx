import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { formatSum } from '../../../../shared/money'
import { apiDelete, apiPost } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { Badge, ErrorNote } from '../../components/ui'
import { Icon } from '../../components/icons/Icon'
import { Button, Field, Input, ListSkeleton, Modal, Select, errorMessage, formatDate } from './ui'

/** To'lov usullari: serverdagi PAYMENT_METHODS bilan bir xil */
const METHODS = ['cash', 'card', 'click', 'payme', 'other'] as const

interface CourseOption {
  id: number
  title_uz: string
  price: number | null
}
interface GrantValue {
  courseId: string
  amount: string
  method: string
  note: string
}
const blank: GrantValue = { courseId: '', amount: '', method: 'card', note: '' }

const toBody = (v: GrantValue) => ({ courseId: Number(v.courseId), amount: v.amount === '' ? undefined : Number(v.amount), method: v.method, note: v.note })

/** Kurs, summa, usul va izoh: chatdagi oynada ham, foydalanuvchi kartasida ham bir xil */
function GrantFields({ courses, value, onChange }: { courses: CourseOption[]; value: GrantValue; onChange: (v: GrantValue) => void }) {
  const { t, i18n } = useTranslation()
  return (
    <>
      <Field label={t('adminUi.access.course')}>
        <Select
          required
          value={value.courseId}
          onChange={(e) => {
            // Kurs tanlanganda summa o'sha kurs narxiga to'ldiriladi (kerak bo'lsa admin o'zgartiradi)
            const c = courses.find((x) => String(x.id) === e.target.value)
            onChange({ ...value, courseId: e.target.value, amount: c?.price ? String(c.price) : '' })
          }}
        >
          <option value="">{t('adminUi.access.coursePick')}</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title_uz} · {c.price ? formatSum(c.price, i18n.language) : t('courses.free')}
            </option>
          ))}
        </Select>
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('adminUi.access.amount')}>
          <Input type="number" min={0} step={1000} inputMode="numeric" value={value.amount} onChange={(e) => onChange({ ...value, amount: e.target.value })} placeholder="0" />
        </Field>
        <Field label={t('adminUi.access.method')}>
          <Select value={value.method} onChange={(e) => onChange({ ...value, method: e.target.value })}>
            {METHODS.map((m) => (
              <option key={m} value={m}>
                {t(`adminUi.access.methods.${m}`)}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label={t('adminUi.access.note')} hint={t('adminUi.access.noteHint')}>
        <Input value={value.note} maxLength={500} onChange={(e) => onChange({ ...value, note: e.target.value })} />
      </Field>
    </>
  )
}

/**
 * Chatdan kirishni ochish. Kurs oldindan tanlanmaydi: suhbatda faqat oxirgi so'ralgan kurs saqlanadi,
 * o'quvchi esa boshqa kursga to'lagan bo'lishi mumkin. Admin kursni o'zi tanlaydi.
 */
export function GrantModal({
  userName,
  asked,
  endpoint,
  onClose,
  onDone,
}: {
  userName: string
  /** Suhbatda oxirgi so'ralgan kurs (faqat eslatma sifatida) */
  asked: { id: number; title: string } | null
  endpoint: string
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation()
  const { data } = useApi<{ data: CourseOption[] }>('/admin/courses')
  const [value, setValue] = useState(blank)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const courses = data?.data ?? []

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      await apiPost(endpoint, toBody(value))
      onDone()
    } catch (x) {
      setErr(errorMessage(x))
      setBusy(false)
    }
  }

  const pickAsked = () => {
    const c = courses.find((x) => x.id === asked?.id)
    if (c) setValue({ ...value, courseId: String(c.id), amount: c.price ? String(c.price) : '' })
  }

  return (
    <Modal
      icon="lock"
      title={t('adminUi.access.grantTitle')}
      subtitle={userName}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <div className="ml-auto flex gap-2">
          <Button variant="ghost" onClick={onClose}>
            {t('admin.cancel')}
          </Button>
          <Button type="submit" disabled={busy || !value.courseId}>
            <Icon name="check" className="size-4" />
            {t('adminUi.access.grantSubmit')}
          </Button>
        </div>
      }
    >
      <p className="flex items-start gap-2.5 rounded-2xl border border-brand-500/20 bg-brand-50 px-4 py-3 text-sm text-ink-300">
        <Icon name="help" className="mt-0.5 size-4 shrink-0 text-brand-600" />
        <span>
          {t('adminUi.access.grantWarning')}
          {asked && (
            <>
              {' '}
              <button type="button" onClick={pickAsked} className="font-semibold text-brand-700 underline-offset-2 hover:underline">
                {t('adminUi.access.askedCourse', { title: asked.title })}
              </button>
            </>
          )}
        </span>
      </p>
      <GrantFields courses={courses} value={value} onChange={setValue} />
      {err && <ErrorNote>{err}</ErrorNote>}
    </Modal>
  )
}

interface AccessData {
  courses: { id: number; title: string; price: number; published: boolean; enrolledAt: string }[]
  history: {
    id: number
    courseId: number | null
    courseTitle: string
    amount: number
    method: string
    note: string | null
    createdAt: string
    grantedBy: string | null
    revokedAt: string | null
    revokedBy: string | null
    revokeNote: string | null
  }[]
}

/** Foydalanuvchi kartasi: kurslari, kirishni ochish va yopish, to'lovlar tarixi */
export function UserCoursesModal({ user, onClose }: { user: { id: number; name: string }; onClose: () => void }) {
  const { t, i18n } = useTranslation()
  const { data, error, loading, reload } = useApi<AccessData>(`/admin/users/${user.id}/enrollments`)
  const { data: all } = useApi<{ data: CourseOption[] }>('/admin/courses')
  const [value, setValue] = useState(blank)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  /** Yopish so'ralgan kurs (ikki bosqich: sabab yoziladi, keyin tasdiqlanadi) */
  const [revoking, setRevoking] = useState<number | null>(null)
  const [reason, setReason] = useState('')

  const open = new Set(data?.courses.map((c) => c.id))
  const options = (all?.data ?? []).filter((c) => !open.has(c.id))

  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setErr(null)
    try {
      await action()
      setValue(blank)
      setRevoking(null)
      setReason('')
      reload()
    } catch (x) {
      setErr(errorMessage(x))
    } finally {
      setBusy(false)
    }
  }

  const grant = (e: FormEvent) => {
    e.preventDefault()
    void run(() => apiPost(`/admin/users/${user.id}/enroll`, toBody(value)))
  }

  return (
    <Modal icon="layers" size="lg" title={t('adminUi.access.title')} subtitle={user.name} onClose={onClose}>
      {error != null && <ErrorNote>{errorMessage(error)}</ErrorNote>}
      {err && <ErrorNote>{err}</ErrorNote>}

      <section>
        <h3 className="text-xs font-bold tracking-wide text-ink-300 uppercase">{t('adminUi.access.openCourses')}</h3>
        {loading && !data ? (
          <ListSkeleton />
        ) : data && data.courses.length === 0 ? (
          <p className="mt-2 rounded-2xl bg-ink-950/80 px-3.5 py-3 text-sm text-ink-500">{t('adminUi.access.none')}</p>
        ) : (
          <ul className="mt-2 divide-y divide-ink-100/6 rounded-2xl border border-ink-100/8">
            {data?.courses.map((c) => (
              <li key={c.id} className="px-3.5 py-3">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-ink-100">{c.title}</p>
                    <p className="text-xs text-ink-500">
                      {c.price > 0 ? formatSum(c.price, i18n.language) : t('courses.free')} · {formatDate(c.enrolledAt, false)}
                      {!c.published && <> · {t('adminUi.access.unpublished')}</>}
                    </p>
                  </div>
                  {revoking !== c.id && (
                    <Button
                      variant="danger"
                      onClick={() => {
                        setRevoking(c.id)
                        setReason('')
                      }}
                    >
                      <Icon name="lock" className="size-4" />
                      {t('adminUi.access.revoke')}
                    </Button>
                  )}
                </div>
                {revoking === c.id && (
                  <div className="mt-3 space-y-2 rounded-2xl bg-rose-500/8 p-3">
                    <p className="text-xs text-ink-300">{t('adminUi.access.revokeHint')}</p>
                    <Input value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} placeholder={t('adminUi.access.revokeReason')} aria-label={t('adminUi.access.revokeReason')} />
                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" onClick={() => setRevoking(null)}>
                        {t('admin.cancel')}
                      </Button>
                      <Button variant="danger" disabled={busy} onClick={() => void run(() => apiDelete(`/admin/users/${user.id}/enroll/${c.id}`, { note: reason }))}>
                        {t('adminUi.access.revokeYes')}
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <form onSubmit={grant} className="space-y-3 rounded-2xl border border-ink-100/8 p-4">
        <h3 className="text-xs font-bold tracking-wide text-ink-300 uppercase">{t('adminUi.access.grantTitle')}</h3>
        <GrantFields courses={options} value={value} onChange={setValue} />
        <div className="flex justify-end">
          <Button type="submit" disabled={busy || !value.courseId}>
            <Icon name="check" className="size-4" />
            {t('adminUi.access.grantSubmit')}
          </Button>
        </div>
      </form>

      {data && data.history.length > 0 && (
        <section>
          <h3 className="text-xs font-bold tracking-wide text-ink-300 uppercase">{t('adminUi.access.history')}</h3>
          <ul className="mt-2 divide-y divide-ink-100/6 rounded-2xl border border-ink-100/8">
            {data.history.map((h) => (
              <li key={h.id} className="px-3.5 py-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 flex-1 truncate font-semibold text-ink-100">{h.courseTitle}</span>
                  <span className="font-semibold text-ink-100 tabular-nums">{formatSum(h.amount, i18n.language)}</span>
                  {h.revokedAt ? (
                    <Badge tone="danger" className="normal-case tracking-normal">
                      {t('adminUi.access.revoked')}
                    </Badge>
                  ) : (
                    <Badge tone="success" className="normal-case tracking-normal">
                      {t('adminUi.access.active')}
                    </Badge>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-ink-500">
                  {t(`adminUi.access.methods.${h.method}`, { defaultValue: h.method })} · {formatDate(h.createdAt)}
                  {h.grantedBy && <> · {t('adminUi.access.by', { name: h.grantedBy })}</>}
                  {h.note && <> · {h.note}</>}
                </p>
                {h.revokedAt && (
                  <p className="mt-0.5 text-xs text-ink-500">
                    {t('adminUi.access.revokedAt', { date: formatDate(h.revokedAt) })}
                    {h.revokedBy && <> · {t('adminUi.access.by', { name: h.revokedBy })}</>}
                    {h.revokeNote && <> · {h.revokeNote}</>}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </Modal>
  )
}
