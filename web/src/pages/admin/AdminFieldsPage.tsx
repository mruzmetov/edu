import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { LuPlus } from 'react-icons/lu'
import { apiDelete, apiPost, apiPut } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { pickIcon } from '../../lib/icons'
import { IconPicker } from '../../components/IconPicker'
import { Button, Field, Input, Select, Textarea, Toggle, StatusPill, errorMessage } from './ui'

interface Row {
  id: number
  slug: string
  name_uz: string
  name_ru: string | null
  description_uz: string | null
  description_ru: string | null
  icon: string | null
  sort_order: number
  is_active: number
}
interface FieldRow extends Row {
  cover_url: string | null
}
interface SectionRow extends Row {
  field_id: number
  course_count: number
}

type Editing = { kind: 'field' | 'section'; id: number | 'new' } | null

const blank = { name_uz: '', name_ru: '', description_uz: '', description_ru: '', icon: '', slug: '', sort_order: 0, is_active: true, field_id: '', cover_url: '' }

function Badge({ slug, icon }: { slug: string; icon: string | null }) {
  const Icon = pickIcon(slug, icon)
  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-lavender-100 text-brand-600" aria-hidden="true">
      <Icon className="size-5" />
    </span>
  )
}

/** Admin: sohalar va ularning bo'limlari (navbar "Sohalar" menyusi shu yerdan boshqariladi) */
export function AdminFieldsPage() {
  const { t } = useTranslation()
  const { data, reload } = useApi<{ data: FieldRow[]; sections: SectionRow[] }>('/admin/fields')
  const [editing, setEditing] = useState<Editing>(null)
  const [form, setForm] = useState(blank)
  const [err, setErr] = useState<string | null>(null)

  const open = (kind: 'field' | 'section', r?: Row & { field_id?: number; cover_url?: string | null }, fieldId?: number) => {
    setErr(null)
    setEditing({ kind, id: r ? r.id : 'new' })
    setForm(
      r
        ? {
            name_uz: r.name_uz,
            name_ru: r.name_ru ?? '',
            description_uz: r.description_uz ?? '',
            description_ru: r.description_ru ?? '',
            icon: r.icon ?? '',
            slug: r.slug,
            sort_order: r.sort_order,
            is_active: !!r.is_active,
            field_id: r.field_id ? String(r.field_id) : '',
            cover_url: r.cover_url ?? '',
          }
        : { ...blank, field_id: fieldId ? String(fieldId) : '' },
    )
  }

  const base = editing?.kind === 'field' ? '/admin/fields' : '/admin/sections'

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!editing) return
    try {
      if (editing.id === 'new') await apiPost(base, form)
      else await apiPut(`${base}/${editing.id}`, form)
      setEditing(null)
      reload()
    } catch (x) {
      setErr(errorMessage(x))
    }
  }

  return (
    <div className={`grid items-start gap-8 ${editing ? 'lg:grid-cols-[1.3fr_1fr]' : ''}`}>
      <div>
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-ink-100">{t('admin.nav.fields')}</h2>
            <p className="text-sm text-ink-500">{t('admin.fieldsHint')}</p>
          </div>
          <Button onClick={() => open('field')}>
            <LuPlus className="inline-block size-4 align-[-0.2em]" aria-hidden="true" /> {t('admin.newField')}
          </Button>
        </div>
        <div className="mt-5 space-y-5">
          {data?.data.map((f) => (
            <section key={f.id} className="rounded-2xl border border-ink-100/10 bg-ink-900">
              <div className="flex items-center gap-3 border-b border-ink-100/5 px-4 py-3">
                <Badge slug={f.slug} icon={f.icon} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-ink-100">{f.name_uz}</p>
                  <p className="text-xs text-ink-500">/sohalar/{f.slug}</p>
                </div>
                <StatusPill on={!!f.is_active} onLabel={t('admin.active')} offLabel={t('admin.draft')} />
                <button type="button" className="text-sm font-semibold text-brand-600 hover:underline" onClick={() => open('field', f)}>
                  {t('admin.edit')}
                </button>
              </div>
              <ul className="divide-y divide-ink-100/5">
                {data.sections
                  .filter((s) => s.field_id === f.id)
                  .map((s) => (
                    <li key={s.id} className="flex items-center gap-3 px-4 py-2.5 pl-8">
                      <Badge slug={s.slug} icon={s.icon} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink-100">{s.name_uz}</p>
                        <p className="text-xs text-ink-500">{t('fields.courseCount', { count: s.course_count })}</p>
                      </div>
                      {!s.is_active && <StatusPill on={false} onLabel="" offLabel={t('admin.draft')} />}
                      <button type="button" className="text-sm font-semibold text-brand-600 hover:underline" onClick={() => open('section', s)}>
                        {t('admin.edit')}
                      </button>
                    </li>
                  ))}
              </ul>
              <button type="button" onClick={() => open('section', undefined, f.id)} className="flex w-full items-center gap-2 px-4 py-3 pl-8 text-sm font-semibold text-brand-600 hover:bg-ink-800">
                <LuPlus className="size-4" aria-hidden="true" /> {t('admin.newSection')}
              </button>
            </section>
          ))}
        </div>
      </div>
      {editing && (
        <form onSubmit={save} className="space-y-4 rounded-2xl border border-ink-100/10 bg-ink-900 p-5 lg:sticky lg:top-6">
          <h3 className="font-bold text-ink-100">{editing.kind === 'field' ? t('admin.fieldForm') : t('admin.sectionForm')}</h3>
          {editing.kind === 'section' && (
            <Field label={t('admin.fields.field')}>
              <Select required value={form.field_id} onChange={(e) => setForm({ ...form, field_id: e.target.value })}>
                {data?.data.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name_uz}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <Field label={t('admin.fields.nameUz')}>
            <Input required value={form.name_uz} onChange={(e) => setForm({ ...form, name_uz: e.target.value })} />
          </Field>
          <Field label={t('admin.fields.nameRu')}>
            <Input value={form.name_ru} onChange={(e) => setForm({ ...form, name_ru: e.target.value })} />
          </Field>
          <Field label={t('admin.fields.descriptionUz')}>
            <Textarea rows={2} value={form.description_uz} onChange={(e) => setForm({ ...form, description_uz: e.target.value })} />
          </Field>
          {editing && (
            <Field label={t('admin.fields.cover')} hint={t('admin.fieldCoverHint')}>
              <Input value={form.cover_url} onChange={(e) => setForm({ ...form, cover_url: e.target.value })} placeholder={editing.kind === 'field' ? 'https://… yoki /fields/it.jpg' : 'https://… yoki /sections/fizika.jpg'} />
            </Field>
          )}
          <Field label={t('admin.fields.icon')}>
            <IconPicker value={form.icon} onChange={(icon) => setForm({ ...form, icon })} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('admin.fields.slug')}>
              <Input value={form.slug} disabled={editing.id !== 'new'} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="robototexnika" />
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
            {editing.id !== 'new' && (
              <Button
                variant="danger"
                className="ml-auto"
                onClick={async () => {
                  if (!window.confirm(t(editing.kind === 'field' ? 'admin.confirmDeleteField' : 'admin.confirmDelete'))) return
                  await apiDelete(`${base}/${editing.id}`)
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
