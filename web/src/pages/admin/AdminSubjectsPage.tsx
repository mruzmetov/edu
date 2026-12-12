import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { apiDelete, apiPost, apiPut } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { Button, Field, Input, Textarea, Toggle, StatusPill, errorMessage } from './ui'
import { SUBJECT_ICON_CHOICES } from '../../lib/icons'
import { SubjectBadge } from '../../components/SubjectBadge'
import { LuPlus } from 'react-icons/lu'

interface SubjectRow {
  id: number
  slug: string
  name_uz: string
  name_ru: string | null
  description_uz: string | null
  category: string
  icon: string | null
  sort_order: number
  is_active: number
  lab_count: number
}

const blank = { name_uz: '', name_ru: '', description_uz: '', category: '', icon: '', slug: '', sort_order: 0, is_active: true }

export function AdminSubjectsPage() {
  const { t } = useTranslation()
  const { data, reload } = useApi<{ data: SubjectRow[] }>('/admin/subjects')
  const [editing, setEditing] = useState<number | 'new' | null>(null)
  const [form, setForm] = useState(blank)
  const [err, setErr] = useState<string | null>(null)

  const open = (s?: SubjectRow) => {
    setErr(null)
    setEditing(s ? s.id : 'new')
    setForm(
      s
        ? { name_uz: s.name_uz, name_ru: s.name_ru ?? '', description_uz: s.description_uz ?? '', category: s.category, icon: s.icon ?? '', slug: s.slug, sort_order: s.sort_order, is_active: !!s.is_active }
        : blank,
    )
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    try {
      if (editing === 'new') await apiPost('/admin/subjects', form)
      else await apiPut(`/admin/subjects/${editing}`, form)
      setEditing(null)
      reload()
    } catch (x) {
      setErr(errorMessage(x))
    }
  }

  return (
    <div className={`grid items-start gap-8 ${editing !== null ? 'lg:grid-cols-[1.3fr_1fr]' : ''}`}>
      <div>
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-ink-100">{t('admin.nav.subjects')}</h2>
          <Button onClick={() => open()}><LuPlus className="inline-block size-4 align-[-0.2em]" aria-hidden="true" /> {t('admin.new')}</Button>
        </div>
        <ul className="mt-5 space-y-2">
          {data?.data.map((s) => (
            <li key={s.id} className="flex items-center gap-3 rounded-2xl border border-ink-100/10 bg-ink-900 px-4 py-3">
              <SubjectBadge slug={s.slug} icon={s.icon} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-ink-100">{s.name_uz}</p>
                <p className="text-xs text-ink-500">
                  {s.category} · {t('attestation.materials', { count: s.lab_count })}
                </p>
              </div>
              <StatusPill on={!!s.is_active} onLabel={t('admin.active')} offLabel={t('admin.draft')} />
              <button type="button" className="text-sm font-semibold text-brand-600 hover:underline" onClick={() => open(s)}>
                {t('admin.edit')}
              </button>
            </li>
          ))}
        </ul>
      </div>
      {editing !== null && (
        <form onSubmit={save} className="space-y-4 rounded-2xl lg:sticky lg:top-6 border border-ink-100/10 bg-ink-900 p-5">
          <Field label={t('admin.fields.nameUz')}>
            <Input required value={form.name_uz} onChange={(e) => setForm({ ...form, name_uz: e.target.value })} />
          </Field>
          <Field label={t('admin.fields.nameRu')}>
            <Input value={form.name_ru} onChange={(e) => setForm({ ...form, name_ru: e.target.value })} />
          </Field>
          <Field label={t('admin.fields.descriptionUz')}>
            <Textarea rows={3} value={form.description_uz} onChange={(e) => setForm({ ...form, description_uz: e.target.value })} />
          </Field>
          <Field label={t('admin.fields.icon')}>
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(SUBJECT_ICON_CHOICES).map(([key, Icon]) => (
                <button
                  key={key}
                  type="button"
                  title={key}
                  aria-label={key}
                  aria-pressed={form.icon === key}
                  onClick={() => setForm({ ...form, icon: key })}
                  className={`grid size-10 place-items-center rounded-xl border transition ${form.icon === key ? 'border-brand-500 bg-brand-500 text-white' : 'border-ink-100/10 bg-ink-800 text-ink-300 hover:text-brand-600'}`}
                >
                  <Icon className="size-5" />
                </button>
              ))}
            </div>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('admin.fields.category')}>
              <Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
            </Field>
            <Field label={t('admin.fields.sortOrder')}>
              <Input type="number" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })} />
            </Field>
          </div>
          <Toggle checked={form.is_active} onChange={(v) => setForm({ ...form, is_active: v })} label={t('admin.fields.isActive')} />
          {err && <p className="text-sm text-red-600">{err}</p>}
          <div className="flex gap-2">
            <Button type="submit">{t('admin.save')}</Button>
            <Button variant="ghost" onClick={() => setEditing(null)}>
              {t('admin.cancel')}
            </Button>
            {editing !== 'new' && (
              <Button
                variant="danger"
                className="ml-auto"
                onClick={async () => {
                  if (!window.confirm(t('admin.confirmDelete'))) return
                  await apiDelete(`/admin/subjects/${editing}`)
                  setEditing(null)
                  reload()
                }}
              >
                {t('admin.delete')}
              </Button>
            )}
          </div>
        </form>
      )}
    </div>
  )
}
