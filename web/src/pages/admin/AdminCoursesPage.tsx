import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { apiDelete, apiPost, apiPut } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { Button, Field, Input, Select, Textarea, Toggle, StatusPill, errorMessage } from './ui'
import { LuPlus } from 'react-icons/lu'

interface AdminField {
  id: number
  slug: string
  name_uz: string
}
interface AdminSection {
  id: number
  field_id: number
  name_uz: string
}

interface Course {
  id: number
  slug: string
  title_uz: string
  title_ru: string | null
  description_uz: string | null
  category: string
  section_id: number | null
  cover_url: string | null
  teacher_id: number | null
  is_published: number
  lab_count: number
  price: number
  level: string | null
  duration_text: string | null
  outcomes_uz: string | null
  outcomes_ru: string | null
}

const blank = {
  title_uz: '',
  title_ru: '',
  description_uz: '',
  section_id: '',
  slug: '',
  cover_url: '',
  teacher_id: '',
  is_published: false,
  price: '0',
  level: '',
  duration_text: '',
  outcomes_uz: '',
  outcomes_ru: '',
}

export function AdminCoursesPage() {
  const { t } = useTranslation()
  const { data, reload } = useApi<{ data: Course[] }>('/admin/courses')
  const { data: teachers } = useApi<{ data: { id: number; first_name: string; last_name: string | null }[] }>('/admin/teachers')
  const { data: tree } = useApi<{ data: AdminField[]; sections: AdminSection[] }>('/admin/fields')
  const sectionName = (id: number | null) => {
    const s = tree?.sections.find((x) => x.id === id)
    const f = s && tree?.data.find((x) => x.id === s.field_id)
    return s ? `${f?.name_uz ?? ''} / ${s.name_uz}` : t('admin.fields.noSection')
  }
  const [editing, setEditing] = useState<number | 'new' | null>(null)
  const [form, setForm] = useState(blank)
  const [err, setErr] = useState<string | null>(null)

  const open = (c?: Course) => {
    setErr(null)
    setEditing(c ? c.id : 'new')
    setForm(
      c
        ? {
            title_uz: c.title_uz,
            title_ru: c.title_ru ?? '',
            description_uz: c.description_uz ?? '',
            section_id: c.section_id ? String(c.section_id) : '',
            slug: c.slug,
            cover_url: c.cover_url ?? '',
            teacher_id: c.teacher_id ? String(c.teacher_id) : '',
            is_published: !!c.is_published,
            price: String(c.price ?? 0),
            level: c.level ?? '',
            duration_text: c.duration_text ?? '',
            outcomes_uz: c.outcomes_uz ?? '',
            outcomes_ru: c.outcomes_ru ?? '',
          }
        : blank,
    )
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    try {
      const s = tree?.sections.find((x) => String(x.id) === form.section_id)
      const body = { ...form, category: tree?.data.find((f) => f.id === s?.field_id)?.slug ?? 'boshqa' }
      if (editing === 'new') await apiPost('/admin/courses', body)
      else await apiPut(`/admin/courses/${editing}`, body)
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
          <h2 className="text-xl font-bold text-ink-100">{t('admin.nav.courses')}</h2>
          <Button onClick={() => open()}><LuPlus className="inline-block size-4 align-[-0.2em]" aria-hidden="true" /> {t('admin.new')}</Button>
        </div>
        <ul className="mt-5 space-y-2">
          {data?.data.map((c) => (
            <li key={c.id} className="flex items-center gap-3 rounded-2xl border border-ink-100/10 bg-ink-900 px-4 py-3">
              <div className="flex-1">
                <p className="font-semibold text-ink-100">{c.title_uz}</p>
                <p className="text-xs text-ink-500">
                  /{c.slug} · {sectionName(c.section_id)} · {t('courses.labs', { count: c.lab_count })}
                </p>
              </div>
              <StatusPill on={!!c.is_published} onLabel={t('admin.published')} offLabel={t('admin.draft')} />
              <button type="button" className="text-sm font-semibold text-brand-600 hover:underline" onClick={() => open(c)}>
                {t('admin.edit')}
              </button>
            </li>
          ))}
        </ul>
      </div>
      {editing !== null && (
        <form onSubmit={save} className="space-y-4 rounded-2xl lg:sticky lg:top-6 border border-ink-100/10 bg-ink-900 p-5">
          <Field label={t('admin.fields.titleUz')}>
            <Input required value={form.title_uz} onChange={(e) => setForm({ ...form, title_uz: e.target.value })} />
          </Field>
          <Field label={t('admin.fields.titleRu')}>
            <Input value={form.title_ru} onChange={(e) => setForm({ ...form, title_ru: e.target.value })} />
          </Field>
          <Field label={t('admin.fields.descriptionUz')}>
            <Textarea rows={3} value={form.description_uz} onChange={(e) => setForm({ ...form, description_uz: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('admin.fields.section')}>
              <Select value={form.section_id} onChange={(e) => setForm({ ...form, section_id: e.target.value })}>
                <option value="">{t('admin.fields.noSection')}</option>
                {tree?.data.map((f) => (
                  <optgroup key={f.id} label={f.name_uz}>
                    {tree.sections
                      .filter((s) => s.field_id === f.id)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name_uz}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </Select>
            </Field>
            <Field label={t('admin.fields.slug')}>
              <Input value={form.slug} disabled={editing !== 'new'} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="python-asoslari" />
            </Field>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Field label={t('admin.fields.price')}>
              <Input type="number" min={0} step={1000} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
            </Field>
            <Field label={t('admin.fields.level')}>
              <Select value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })}>
                <option value="">{t('admin.fields.noLevel')}</option>
                {['beginner', 'intermediate', 'advanced'].map((l) => (
                  <option key={l} value={l}>
                    {t(`course.levels.${l}`)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t('admin.fields.durationText')}>
              <Input value={form.duration_text} onChange={(e) => setForm({ ...form, duration_text: e.target.value })} placeholder="8 hafta" />
            </Field>
          </div>
          <Field label={t('admin.fields.outcomesUz')}>
            <Textarea rows={4} value={form.outcomes_uz} onChange={(e) => setForm({ ...form, outcomes_uz: e.target.value })} placeholder={'Python asoslarini o\'rganasiz\nKichik loyiha yaratasiz'} />
          </Field>
          <Field label={t('admin.fields.outcomesRu')}>
            <Textarea rows={3} value={form.outcomes_ru} onChange={(e) => setForm({ ...form, outcomes_ru: e.target.value })} />
          </Field>
          <Field label={t('admin.fields.teacher')}>
            <Select value={form.teacher_id} onChange={(e) => setForm({ ...form, teacher_id: e.target.value })}>
              <option value="">{t('admin.fields.noTeacher')}</option>
              {teachers?.data.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.first_name} {u.last_name ?? ''}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('admin.fields.coverUrl')}>
            <Input value={form.cover_url} onChange={(e) => setForm({ ...form, cover_url: e.target.value })} placeholder="https://..." />
          </Field>
          <Toggle checked={form.is_published} onChange={(v) => setForm({ ...form, is_published: v })} label={t('admin.fields.isPublished')} />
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
                  await apiDelete(`/admin/courses/${editing}`)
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
