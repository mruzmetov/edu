import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { apiDelete, apiPost, apiPut } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { Button, Field, Input, Select, StatusPill, Textarea, Toggle, errorMessage } from './ui'
import { LuPlus } from 'react-icons/lu'

interface Post {
  id: number
  slug: string
  title_uz: string
  title_ru: string | null
  excerpt_uz: string | null
  excerpt_ru: string | null
  body_uz: string | null
  body_ru: string | null
  cover_url: string | null
  tag: string
  is_published: number
  published_at: string
}

const TAGS = ['yangilik', 'yangilanish', 'maqola']
const blank = { title_uz: '', title_ru: '', excerpt_uz: '', excerpt_ru: '', body_uz: '', body_ru: '', cover_url: '', tag: 'yangilik', slug: '', published_at: '', is_published: true }

export function AdminBlogPage() {
  const { t } = useTranslation()
  const { data, reload } = useApi<{ data: Post[] }>('/admin/blog')
  const [editing, setEditing] = useState<number | 'new' | null>(null)
  const [form, setForm] = useState(blank)
  const [err, setErr] = useState<string | null>(null)
  const set = (k: keyof typeof blank) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value })

  const open = (p?: Post) => {
    setErr(null)
    setEditing(p ? p.id : 'new')
    setForm(
      p
        ? {
            title_uz: p.title_uz,
            title_ru: p.title_ru ?? '',
            excerpt_uz: p.excerpt_uz ?? '',
            excerpt_ru: p.excerpt_ru ?? '',
            body_uz: p.body_uz ?? '',
            body_ru: p.body_ru ?? '',
            cover_url: p.cover_url ?? '',
            tag: p.tag,
            slug: p.slug,
            published_at: p.published_at.slice(0, 10),
            is_published: !!p.is_published,
          }
        : blank,
    )
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    try {
      if (editing === 'new') await apiPost('/admin/blog', form)
      else await apiPut(`/admin/blog/${editing}`, form)
      setEditing(null)
      reload()
    } catch (x) {
      setErr(errorMessage(x))
    }
  }

  return (
    <div className={`grid items-start gap-8 ${editing !== null ? 'lg:grid-cols-[1fr_1.2fr]' : ''}`}>
      <div>
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-ink-100">{t('admin.nav.blog')}</h2>
          <Button onClick={() => open()}><LuPlus className="inline-block size-4 align-[-0.2em]" aria-hidden="true" /> {t('admin.new')}</Button>
        </div>
        <ul className="mt-5 space-y-2">
          {data?.data.map((p) => (
            <li key={p.id} className="flex items-center gap-3 rounded-2xl border border-ink-100/10 bg-ink-900 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-ink-100">{p.title_uz}</p>
                <p className="text-xs text-ink-500">
                  {t(`blog.tags.${p.tag}`)} · {p.published_at.slice(0, 10)} · /blog/{p.slug}
                </p>
              </div>
              <StatusPill on={!!p.is_published} onLabel={t('admin.published')} offLabel={t('admin.draft')} />
              <button type="button" className="text-sm font-semibold text-brand-600 hover:underline" onClick={() => open(p)}>
                {t('admin.edit')}
              </button>
            </li>
          ))}
        </ul>
      </div>
      {editing !== null && (
        <form onSubmit={save} className="space-y-4 rounded-2xl border border-ink-100/10 bg-ink-900 p-5 lg:sticky lg:top-20">
          <Field label={t('admin.fields.titleUz')}>
            <Input required value={form.title_uz} onChange={set('title_uz')} />
          </Field>
          <Field label={t('admin.fields.titleRu')}>
            <Input value={form.title_ru} onChange={set('title_ru')} />
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label={t('admin.fields.tag')}>
              <Select value={form.tag} onChange={set('tag')}>
                {TAGS.map((g) => (
                  <option key={g} value={g}>
                    {t(`blog.tags.${g}`)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t('admin.fields.publishedAt')}>
              <Input type="date" value={form.published_at} onChange={set('published_at')} />
            </Field>
            <Field label={t('admin.fields.slug')}>
              <Input value={form.slug} disabled={editing !== 'new'} onChange={set('slug')} placeholder="yangilik-nomi" />
            </Field>
          </div>
          <Field label={t('admin.fields.excerptUz')}>
            <Textarea rows={2} value={form.excerpt_uz} onChange={set('excerpt_uz')} />
          </Field>
          <Field label={t('admin.fields.bodyUz')} hint="Paragraflar orasida bo'sh qator qoldiring.">
            <Textarea rows={8} value={form.body_uz} onChange={set('body_uz')} />
          </Field>
          <details className="rounded-xl border border-ink-100/10 p-3">
            <summary className="cursor-pointer text-sm font-semibold text-ink-300">Русский</summary>
            <div className="mt-3 space-y-4">
              <Field label={t('admin.fields.excerptRu')}>
                <Textarea rows={2} value={form.excerpt_ru} onChange={set('excerpt_ru')} />
              </Field>
              <Field label={t('admin.fields.bodyRu')}>
                <Textarea rows={6} value={form.body_ru} onChange={set('body_ru')} />
              </Field>
            </div>
          </details>
          <Field label={t('admin.fields.coverUrl')}>
            <Input value={form.cover_url} onChange={set('cover_url')} placeholder="https://..." />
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
                  await apiDelete(`/admin/blog/${editing}`)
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
