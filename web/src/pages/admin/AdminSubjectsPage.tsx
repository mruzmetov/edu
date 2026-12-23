import { useMemo, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { apiDelete, apiPost, apiPut } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { PanelPageHeader } from '../../components/layout/PanelPageHeader'
import { Badge, EmptyState, ErrorNote, cx } from '../../components/ui'
import { Icon } from '../../components/icons/Icon'
import {
  Button,
  Field,
  FieldGroup,
  FilterChips,
  IconButton,
  Input,
  ListSkeleton,
  Modal,
  SearchField,
  StatusPill,
  TableCard,
  Textarea,
  Toggle,
  Toolbar,
  errorMessage,
  norm,
  tdCls,
  thCls,
  theadCls,
  trCls,
  useConfirm,
  useCountLabel,
} from './ui'

interface SubjectRow {
  id: number
  slug: string
  name_uz: string
  name_ru: string | null
  description_uz: string | null
  description_ru: string | null
  category: string
  icon: string | null
  sort_order: number
  is_active: number
  lab_count: number
}

type Status = 'all' | 'active' | 'inactive'

const blank = { name_uz: '', name_ru: '', description_uz: '', description_ru: '', category: '', icon: '', slug: '', sort_order: 0, is_active: true }

export function AdminSubjectsPage() {
  const { t } = useTranslation()
  const { data, error, loading, reload } = useApi<{ data: SubjectRow[] }>('/admin/subjects')
  const [editing, setEditing] = useState<number | 'new' | null>(null)
  const [form, setForm] = useState(blank)
  const [err, setErr] = useState<string | null>(null)
  const [listErr, setListErr] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<Status>('all')
  const { confirm, dialog } = useConfirm()
  const countLabel = useCountLabel()

  const rows = useMemo(() => data?.data ?? [], [data])
  const active = rows.filter((s) => s.is_active).length
  const shown = useMemo(() => {
    const needle = norm(q)
    return rows.filter(
      (s) =>
        (status === 'all' || (status === 'active' ? !!s.is_active : !s.is_active)) &&
        (!needle || norm(s.name_uz).includes(needle) || norm(s.name_ru).includes(needle) || norm(s.category).includes(needle)),
    )
  }, [rows, q, status])

  const open = (s?: SubjectRow) => {
    setErr(null)
    setEditing(s ? s.id : 'new')
    setForm(
      s
        ? { name_uz: s.name_uz, name_ru: s.name_ru ?? '', description_uz: s.description_uz ?? '', description_ru: s.description_ru ?? '', category: s.category, icon: s.icon ?? '', slug: s.slug, sort_order: s.sort_order, is_active: !!s.is_active }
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

  /** O'chirish: avval tasdiqlash, keyin o'sha DELETE so'rovi */
  async function remove(id: number, name: string, fromForm: boolean) {
    if (!(await confirm(t('admin.confirmDelete'), { detail: name || undefined }))) return
    try {
      await apiDelete(`/admin/subjects/${id}`)
      if (fromForm) setEditing(null)
      reload()
    } catch (x) {
      if (fromForm) setErr(errorMessage(x))
      else setListErr(errorMessage(x))
    }
  }

  return (
    <div className="space-y-6">
      <PanelPageHeader
        eyebrow={t('adminUi.groups.content')}
        title={t('admin.nav.subjects')}
        subtitle={data ? `${t('adminUi.subjects.subtitle')} · ${t('adminUi.common.total', { count: rows.length })}` : t('adminUi.subjects.subtitle')}
        actions={
          <Button onClick={() => open()}>
            <Icon name="plus" className="size-4" />
            {t('admin.new')}
          </Button>
        }
      />

      <Toolbar>
        <SearchField value={q} onChange={setQ} placeholder={t('adminUi.common.searchPlaceholder')} label={t('adminUi.common.searchLabel')} />
        <FilterChips
          label={t('adminUi.common.filterLabel')}
          value={status}
          onChange={setStatus}
          options={[
            { value: 'all', label: t('adminUi.common.all'), count: rows.length },
            { value: 'active', label: t('admin.active'), count: active },
            { value: 'inactive', label: t('admin.draft'), count: rows.length - active },
          ]}
        />
      </Toolbar>

      {listErr && <ErrorNote>{listErr}</ErrorNote>}
      {error != null && <ErrorNote>{errorMessage(error)}</ErrorNote>}

      {loading && !data ? (
        <ListSkeleton />
      ) : rows.length === 0 ? (
        <EmptyState
          icon="award"
          title={t('adminUi.subjects.emptyTitle')}
          text={t('adminUi.subjects.emptyText')}
          action={
            <Button onClick={() => open()}>
              <Icon name="plus" className="size-4" />
              {t('admin.new')}
            </Button>
          }
        />
      ) : shown.length === 0 ? (
        <EmptyState icon="search" title={t('adminUi.common.noResults')} text={t('adminUi.common.noResultsText')} />
      ) : (
        <TableCard footer={countLabel(shown.length, rows.length)}>
          <table className="w-full min-w-[640px] text-sm">
            <thead className={theadCls}>
              <tr>
                <th scope="col" className={thCls}>
                  {t('adminUi.subjects.colSubject')}
                </th>
                <th scope="col" className={thCls}>
                  {t('adminUi.subjects.colMaterials')}
                </th>
                <th scope="col" className={thCls}>
                  {t('admin.fields.sortOrder')}
                </th>
                <th scope="col" className={thCls}>
                  {t('adminUi.common.status')}
                </th>
                <th scope="col" className={cx(thCls, 'text-right')}>
                  <span className="sr-only">{t('adminUi.common.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100/6">
              {shown.map((s) => (
                <tr key={s.id} className={trCls}>
                  <td className={tdCls}>
                    <div className="flex items-center gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-lavender-300/50 text-xl leading-none" aria-hidden="true">
                        {s.icon ?? '📘'}
                      </span>
                      <div className="min-w-0">
                        <button type="button" onClick={() => open(s)} className="block max-w-[320px] truncate text-left font-semibold text-ink-100 hover:text-brand-700">
                          {s.name_uz}
                        </button>
                        <p className="truncate text-xs text-ink-500">{s.category || '—'}</p>
                      </div>
                    </div>
                  </td>
                  <td className={tdCls}>
                    <Badge tone={s.lab_count > 0 ? 'brand' : 'neutral'} className="normal-case tracking-normal">
                      {t('attestation.materials', { count: s.lab_count })}
                    </Badge>
                  </td>
                  <td className={cx(tdCls, 'text-ink-500 tabular-nums')}>#{s.sort_order}</td>
                  <td className={tdCls}>
                    <StatusPill on={!!s.is_active} onLabel={t('admin.active')} offLabel={t('admin.draft')} />
                  </td>
                  <td className={cx(tdCls, 'text-right')}>
                    <div className="flex items-center justify-end gap-0.5">
                      <IconButton icon="edit" label={t('adminUi.common.editItem', { name: s.name_uz })} onClick={() => open(s)} />
                      <IconButton icon="trash" tone="danger" label={t('adminUi.common.deleteItem', { name: s.name_uz })} onClick={() => remove(s.id, s.name_uz, false)} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableCard>
      )}

      {editing !== null && (
        <Modal
          icon="award"
          title={editing === 'new' ? t('adminUi.subjects.formNew') : t('adminUi.subjects.formEdit')}
          subtitle={editing === 'new' ? undefined : form.name_uz}
          onClose={() => setEditing(null)}
          onSubmit={save}
          footer={
            <>
              {editing !== 'new' && (
                <Button variant="danger" onClick={() => remove(editing, form.name_uz, true)}>
                  <Icon name="trash" className="size-4" />
                  {t('admin.delete')}
                </Button>
              )}
              <div className="ml-auto flex gap-2">
                <Button variant="ghost" onClick={() => setEditing(null)}>
                  {t('admin.cancel')}
                </Button>
                <Button type="submit">
                  <Icon name="check" className="size-4" />
                  {t('admin.save')}
                </Button>
              </div>
            </>
          }
        >
          <FieldGroup title={t('adminUi.subjects.sections.basics')}>
            <Field label={t('admin.fields.nameUz')}>
              <Input required value={form.name_uz} onChange={(e) => setForm({ ...form, name_uz: e.target.value })} />
            </Field>
            <Field label={t('admin.fields.nameRu')}>
              <Input value={form.name_ru} onChange={(e) => setForm({ ...form, name_ru: e.target.value })} />
            </Field>
            <Field label={t('admin.fields.descriptionUz')}>
              <Textarea rows={3} value={form.description_uz} onChange={(e) => setForm({ ...form, description_uz: e.target.value })} />
            </Field>
            <Field label={t('admin.fields.descriptionRu')}>
              <Textarea rows={3} value={form.description_ru} onChange={(e) => setForm({ ...form, description_ru: e.target.value })} />
            </Field>
          </FieldGroup>
          <FieldGroup title={t('adminUi.subjects.sections.settings')}>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label={t('admin.fields.category')}>
                <Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
              </Field>
              <Field label={t('admin.fields.icon')}>
                <Input value={form.icon} maxLength={8} onChange={(e) => setForm({ ...form, icon: e.target.value })} />
              </Field>
              <Field label={t('admin.fields.sortOrder')}>
                <Input type="number" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })} />
              </Field>
            </div>
            <Toggle checked={form.is_active} onChange={(v) => setForm({ ...form, is_active: v })} label={t('admin.fields.isActive')} />
          </FieldGroup>
          {err && <ErrorNote>{err}</ErrorNote>}
        </Modal>
      )}
      {dialog}
    </div>
  )
}
