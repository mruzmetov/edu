import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { apiDelete, apiPost } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { PanelPageHeader } from '../../components/layout/PanelPageHeader'
import { Badge, Button as UiButton, Card, EmptyState, ErrorNote } from '../../components/ui'
import { Icon } from '../../components/icons/Icon'
import { Field, IconButton, Input, ListSkeleton, Select, Textarea, errorMessage, formatDate, useConfirm } from './ui'

interface Announcement {
  id: number
  title: string
  body: string | null
  title_ru: string | null
  body_ru: string | null
  audience: 'all' | 'students' | 'teachers'
  created_at: string
}

const AUDIENCES = ['all', 'students', 'teachers'] as const
/** E'lon qo'ng'iroqchada shuncha kun ko'rinadi (server: lib/notifications.ts) */
const VISIBLE_DAYS = 30

/** Admin: foydalanuvchilarning qo'ng'iroqchasida chiqadigan e'lonlar */
export function AdminAnnouncementsPage() {
  const { t } = useTranslation()
  const { data, error, loading, reload } = useApi<{ data: Announcement[] }>('/admin/announcements')
  const [form, setForm] = useState({ title: '', body: '', title_ru: '', body_ru: '', audience: 'all' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const { confirm, dialog } = useConfirm()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setErr(null)
    setSent(false)
    try {
      await apiPost('/admin/announcements', form)
      setForm({ title: '', body: '', title_ru: '', body_ru: '', audience: form.audience })
      setSent(true)
      reload()
    } catch (e2) {
      setErr(errorMessage(e2))
    } finally {
      setBusy(false)
    }
  }

  const remove = async (a: Announcement) => {
    if (!(await confirm(t('adminUi.announce.deleteConfirm'), { detail: a.title }))) return
    await apiDelete(`/admin/announcements/${a.id}`).catch(() => {})
    reload()
  }

  const rows = data?.data ?? []
  const active = (a: Announcement) => Date.now() - Date.parse(a.created_at) < VISIBLE_DAYS * 86_400_000

  return (
    <div className="space-y-6">
      <PanelPageHeader eyebrow={t('adminUi.groups.access')} title={t('admin.nav.announcements')} subtitle={t('adminUi.announce.subtitle')} />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] xl:items-start">
        <Card>
          <form onSubmit={submit} className="space-y-4">
            <h2 className="flex items-center gap-2 text-base font-bold text-ink-100">
              <Icon name="megaphone" className="size-5 text-brand-500" />
              {t('adminUi.announce.new')}
            </h2>
            <Field label={t('adminUi.announce.fieldTitle')}>
              <Input required maxLength={120} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </Field>
            <Field label={t('adminUi.announce.fieldBody')} hint={t('adminUi.announce.bodyHint')}>
              <Textarea rows={4} maxLength={600} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
            </Field>
            <Field label={t('adminUi.announce.fieldTitleRu')} hint={t('adminUi.announce.ruHint')}>
              <Input lang="ru" maxLength={120} value={form.title_ru} onChange={(e) => setForm({ ...form, title_ru: e.target.value })} />
            </Field>
            <Field label={t('adminUi.announce.fieldBodyRu')}>
              <Textarea lang="ru" rows={3} maxLength={600} disabled={!form.title_ru.trim()} value={form.body_ru} onChange={(e) => setForm({ ...form, body_ru: e.target.value })} />
            </Field>
            <Field label={t('adminUi.announce.audience')}>
              <Select value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })}>
                {AUDIENCES.map((a) => (
                  <option key={a} value={a}>
                    {t(`adminUi.announce.audiences.${a}`)}
                  </option>
                ))}
              </Select>
            </Field>
            {err && <ErrorNote>{err}</ErrorNote>}
            {sent && (
              <p className="flex items-center gap-2 rounded-2xl bg-emerald-500/12 px-3.5 py-2.5 text-sm font-semibold text-emerald-800" role="status">
                <Icon name="checkCircle" className="size-4" />
                {t('adminUi.announce.published')}
              </p>
            )}
            <UiButton type="submit" disabled={busy || !form.title.trim()}>
              <Icon name="send" className="size-4" />
              {t('adminUi.announce.publish')}
            </UiButton>
          </form>
        </Card>

        <section aria-labelledby="announce-list" className="space-y-3">
          <h2 id="announce-list" className="text-base font-bold text-ink-100">
            {t('adminUi.announce.listTitle')}
          </h2>
          {error != null && <ErrorNote>{errorMessage(error)}</ErrorNote>}
          {loading && !data ? (
            <ListSkeleton rows={3} />
          ) : rows.length === 0 ? (
            <EmptyState icon="megaphone" title={t('adminUi.announce.empty')} text={t('adminUi.announce.emptyText')} />
          ) : (
            <ul className="space-y-3">
              {rows.map((a) => (
                <li key={a.id} className="flex items-start gap-3 rounded-3xl border border-ink-100/8 bg-ink-900 p-4 shadow-card">
                  <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600">
                    <Icon name="megaphone" className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-ink-100">{a.title}</p>
                    {a.body && <p className="mt-1 text-sm leading-relaxed whitespace-pre-line text-ink-300">{a.body}</p>}
                    {a.title_ru && (
                      <div lang="ru" className="mt-2 border-l-2 border-brand-300 pl-3">
                        <p className="text-sm font-semibold text-ink-100">{a.title_ru}</p>
                        {a.body_ru && <p className="mt-0.5 text-sm leading-relaxed whitespace-pre-line text-ink-300">{a.body_ru}</p>}
                      </div>
                    )}
                    <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-500">
                      <Badge tone="brand" className="normal-case tracking-normal">
                        {t(`adminUi.announce.audiences.${a.audience}`)}
                      </Badge>
                      {!a.title_ru && (
                        <Badge tone="neutral" className="normal-case tracking-normal">
                          {t('adminUi.announce.onlyUz')}
                        </Badge>
                      )}
                      <Badge tone={active(a) ? 'success' : 'neutral'} className="normal-case tracking-normal">
                        {active(a) ? t('adminUi.announce.active') : t('adminUi.announce.expired')}
                      </Badge>
                      {formatDate(a.created_at)}
                    </p>
                  </div>
                  <IconButton icon="trash" tone="danger" label={`${t('admin.delete')}: ${a.title}`} onClick={() => void remove(a)} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      {dialog}
    </div>
  )
}
