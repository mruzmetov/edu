import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { apiDelete, apiPost, apiPut } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { Button, Field, Input, Select, Toggle, StatusPill, errorMessage } from './ui'
import { LuPlus } from 'react-icons/lu'

interface BannerRow {
  id: number
  placement: 'hero' | 'login'
  badge_uz: string | null
  title_uz: string
  title_ru: string | null
  subtitle_uz: string | null
  cta_uz: string | null
  link_url: string | null
  image_url: string | null
  sort_order: number
  is_active: number
}

type Form = Omit<BannerRow, 'id' | 'is_active'> & { is_active: boolean }
const blank: Form = { placement: 'hero', badge_uz: '', title_uz: '', title_ru: '', subtitle_uz: '', cta_uz: '', link_url: '', image_url: '', sort_order: 0, is_active: true }

export function AdminBannersPage() {
  const { t } = useTranslation()
  const { data, reload } = useApi<{ data: BannerRow[] }>('/admin/banners')
  const [editing, setEditing] = useState<number | 'new' | null>(null)
  const [form, setForm] = useState<Form>(blank)
  const [err, setErr] = useState<string | null>(null)

  const open = (b?: BannerRow) => {
    setErr(null)
    setEditing(b ? b.id : 'new')
    setForm(b ? { ...b, is_active: !!b.is_active } : blank)
  }
  const f = (k: keyof Form) => ({
    value: (form[k] as string | number | null) ?? '',
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value }),
  })

  async function save(e: FormEvent) {
    e.preventDefault()
    try {
      const body = { ...form, sort_order: Number(form.sort_order) }
      if (editing === 'new') await apiPost('/admin/banners', body)
      else await apiPut(`/admin/banners/${editing}`, body)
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
          <h2 className="text-xl font-bold text-ink-100">{t('admin.nav.banners')}</h2>
          <Button onClick={() => open()}><LuPlus className="inline-block size-4 align-[-0.2em]" aria-hidden="true" /> {t('admin.new')}</Button>
        </div>
        <ul className="mt-5 space-y-2">
          {data?.data.map((b) => (
            <li key={b.id} className="flex items-center gap-3 rounded-2xl border border-ink-100/10 bg-ink-900 px-4 py-3">
              <span className="w-24 shrink-0 text-xs text-ink-500">
                {b.placement === 'hero' ? t('admin.placementHero') : t('admin.placementLogin')} · #{b.sort_order}
              </span>
              <p className="flex-1 text-sm font-semibold text-ink-100">{b.title_uz}</p>
              <StatusPill on={!!b.is_active} onLabel={t('admin.active')} offLabel={t('admin.draft')} />
              <button type="button" className="text-sm font-semibold text-brand-600 hover:underline" onClick={() => open(b)}>
                {t('admin.edit')}
              </button>
            </li>
          ))}
        </ul>
      </div>
      {editing !== null && (
        <form onSubmit={save} className="space-y-4 rounded-2xl lg:sticky lg:top-6 border border-ink-100/10 bg-ink-900 p-5">
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('admin.fields.placement')}>
              <Select {...f('placement')}>
                <option value="hero">{t('admin.placementHero')}</option>
                <option value="login">{t('admin.placementLogin')}</option>
              </Select>
            </Field>
            <Field label={t('admin.fields.sortOrder')}>
              <Input type="number" {...f('sort_order')} />
            </Field>
          </div>
          <Field label={t('admin.fields.badge')}>
            <Input {...f('badge_uz')} placeholder="Attestatsiya" />
          </Field>
          <Field label={t('admin.fields.titleUz')}>
            <Input required {...f('title_uz')} />
          </Field>
          <Field label={t('admin.fields.titleRu')}>
            <Input {...f('title_ru')} />
          </Field>
          <Field label={t('admin.fields.subtitle')}>
            <Input {...f('subtitle_uz')} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('admin.fields.cta')}>
              <Input {...f('cta_uz')} placeholder="Batafsil" />
            </Field>
            <Field label={t('admin.fields.link')}>
              <Input {...f('link_url')} placeholder="/attestatsiya" />
            </Field>
          </div>
          <Field label={t('admin.fields.image')}>
            <Input {...f('image_url')} placeholder="https://..." />
          </Field>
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
                  await apiDelete(`/admin/banners/${editing}`)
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
