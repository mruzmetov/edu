import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { formatSum } from '../../../../shared/money'
import { apiDelete, apiPost, apiPut } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { useCatalog, normCategory } from '../../lib/catalog'
import { PanelPageHeader } from '../../components/layout/PanelPageHeader'
import { Badge, EmptyState, ErrorNote, cx } from '../../components/ui'
import { Icon } from '../../components/icons/Icon'
import {
  Button,
  Field,
  FieldGroup,
  FilterChips,
  IconButton,
  Initials,
  Input,
  ListSkeleton,
  Modal,
  SearchField,
  Select,
  StatusPill,
  TableCard,
  Textarea,
  Toggle,
  Toolbar,
  errorField,
  errorMessage,
  norm,
  tdCls,
  thCls,
  theadCls,
  toneFor,
  trCls,
  useConfirm,
  useCountLabel,
  iconLinkCls,
} from './ui'
import { useScope } from './scope'

interface Course {
  id: number
  slug: string
  title_uz: string
  title_ru: string | null
  description_uz: string | null
  description_ru: string | null
  category: string
  cover_url: string | null
  teacher_id: number | null
  is_published: number
  /** So'mda; NULL yoki 0 bo'lsa bepul */
  price: number | null
  lab_count: number
}

type Status = 'all' | 'published' | 'draft'

const blank = { title_uz: '', title_ru: '', description_uz: '', description_ru: '', category: '', slug: '', cover_url: '', teacher_id: '', price: '', is_published: false }

export function AdminCoursesPage() {
  const { t } = useTranslation()
  const scope = useScope()
  const cat = useCatalog()
  const catalogValues = useMemo(() => new Set(cat.all.flatMap((g) => g.directions.map((d) => normCategory(d.value)))), [cat])
  const { data, error, loading, reload } = useApi<{ data: Course[] }>(`${scope.api}/courses`)
  const { data: teachers } = useApi<{ data: { id: number; first_name: string; last_name: string | null }[] }>(scope.teacher ? null : '/admin/teachers')
  const [editing, setEditing] = useState<number | 'new' | null>(null)
  const [form, setForm] = useState(blank)
  const [err, setErr] = useState<string | null>(null)
  const [badField, setBadField] = useState<string | null>(null)
  const [listErr, setListErr] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<Status>('all')
  const { confirm, dialog } = useConfirm()
  const countLabel = useCountLabel()

  const rows = useMemo(() => data?.data ?? [], [data])
  const published = rows.filter((c) => c.is_published).length
  const teacherName = (id: number | null) => {
    const u = id ? teachers?.data.find((x) => x.id === id) : undefined
    return u ? `${u.first_name} ${u.last_name ?? ''}`.trim() : null
  }
  const shown = useMemo(() => {
    const needle = norm(q)
    return rows.filter(
      (c) =>
        (status === 'all' || (status === 'published' ? !!c.is_published : !c.is_published)) &&
        (!needle || norm(c.title_uz).includes(needle) || norm(c.slug).includes(needle) || norm(c.category).includes(needle)),
    )
  }, [rows, q, status])

  const open = (c?: Course) => {
    setErr(null)
    setBadField(null)
    setEditing(c ? c.id : 'new')
    setForm(
      c
        ? { title_uz: c.title_uz, title_ru: c.title_ru ?? '', description_uz: c.description_uz ?? '', description_ru: c.description_ru ?? '', category: c.category, slug: c.slug, cover_url: c.cover_url ?? '', teacher_id: c.teacher_id ? String(c.teacher_id) : '', price: c.price ? String(c.price) : '', is_published: !!c.is_published }
        : blank,
    )
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    try {
      if (editing === 'new') await apiPost(`${scope.api}/courses`, form)
      else await apiPut(`${scope.api}/courses/${editing}`, form)
      setEditing(null)
      reload()
    } catch (x) {
      setErr(errorMessage(x))
      setBadField(errorField(x))
    }
  }

  /** O'chirish: avval tasdiqlash, keyin o'sha DELETE so'rovi */
  async function remove(id: number, title: string, fromForm: boolean) {
    if (!(await confirm(t('admin.confirmDelete'), { detail: title || undefined }))) return
    try {
      await apiDelete(`${scope.api}/courses/${id}`)
      if (fromForm) setEditing(null)
      reload()
    } catch (x) {
      if (fromForm) setErr(errorMessage(x))
      else setListErr(errorMessage(x))
    }
  }

  const subtitle = scope.teacher ? t('adminUi.teach.coursesSubtitle') : t('adminUi.courses.subtitle')
  // O'qituvchi uchun qoralama = admin hali tasdiqlamagan kurs
  const draftLabel = scope.teacher ? t('adminUi.teach.pending') : t('admin.draft')
  const editingCourse = typeof editing === 'number' ? rows.find((c) => c.id === editing) : undefined
  /** O'qituvchi faqat tasdiqlanmagan kursini o'chira oladi (server ham shuni tekshiradi) */
  const canDelete = (c: Course | undefined) => !scope.teacher || (!!c && !c.is_published)

  return (
    <div className="space-y-6">
      <PanelPageHeader
        eyebrow={t('adminUi.groups.content')}
        title={scope.teacher ? t('adminUi.teach.nav.courses') : t('admin.nav.courses')}
        subtitle={data ? `${subtitle} · ${t('adminUi.common.total', { count: rows.length })}` : subtitle}
        actions={
          <Button onClick={() => open()}>
            <Icon name="plus" className="size-4" />
            {t('admin.new')}
          </Button>
        }
      />

      {scope.teacher && (
        <p className="flex items-start gap-2.5 rounded-2xl border border-brand-500/20 bg-brand-50 px-4 py-3 text-sm text-ink-300">
          <Icon name="help" className="mt-0.5 size-4 shrink-0 text-brand-600" />
          {t('adminUi.teach.approvalNote')}
        </p>
      )}

      <Toolbar>
        <SearchField value={q} onChange={setQ} placeholder={t('adminUi.common.searchPlaceholder')} label={t('adminUi.common.searchLabel')} />
        <FilterChips
          label={t('adminUi.common.filterLabel')}
          value={status}
          onChange={setStatus}
          options={[
            { value: 'all', label: t('adminUi.common.all'), count: rows.length },
            { value: 'published', label: t('admin.published'), count: published },
            { value: 'draft', label: draftLabel, count: rows.length - published },
          ]}
        />
      </Toolbar>

      {listErr && <ErrorNote>{listErr}</ErrorNote>}
      {error != null && <ErrorNote>{errorMessage(error)}</ErrorNote>}

      {loading && !data ? (
        <ListSkeleton />
      ) : rows.length === 0 ? (
        <EmptyState
          icon="layers"
          title={t('adminUi.courses.emptyTitle')}
          text={t('adminUi.courses.emptyText')}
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
          <table className="w-full min-w-[720px] text-sm">
            <thead className={theadCls}>
              <tr>
                <th scope="col" className={thCls}>
                  {t('adminUi.courses.colCourse')}
                </th>
                {!scope.teacher && (
                  <th scope="col" className={thCls}>
                    {t('admin.fields.teacher')}
                  </th>
                )}
                <th scope="col" className={thCls}>
                  {t('admin.nav.labs')}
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
              {shown.map((c) => (
                <tr key={c.id} className={trCls}>
                  <td className={tdCls}>
                    <div className="flex items-center gap-3">
                      {c.cover_url ? (
                        <img src={c.cover_url} alt="" loading="lazy" className="size-10 shrink-0 rounded-2xl bg-ink-800 object-cover" />
                      ) : (
                        <Initials text={c.title_uz.slice(0, 1)} tone={toneFor(c.id)} />
                      )}
                      <div className="min-w-0">
                        <button type="button" onClick={() => open(c)} className="block max-w-[320px] truncate text-left font-semibold text-ink-100 hover:text-brand-700">
                          {c.title_uz}
                        </button>
                        <p className="truncate text-xs text-ink-500">
                          /{c.slug}
                          {c.category && <> · {cat.labelOf(c.category)}</>}
                          {!!c.price && <span className="font-semibold text-brand-700"> · {formatSum(c.price)}</span>}
                        </p>
                      </div>
                    </div>
                  </td>
                  {!scope.teacher && <td className={cx(tdCls, 'text-ink-300')}>{teacherName(c.teacher_id) ?? <span className="text-ink-500">{t('admin.fields.noTeacher')}</span>}</td>}
                  <td className={tdCls}>
                    <Badge tone={c.lab_count > 0 ? 'brand' : 'neutral'} className="normal-case tracking-normal">
                      <Icon name="flask" className="size-3.5" />
                      {t('courses.labs', { count: c.lab_count })}
                    </Badge>
                  </td>
                  <td className={tdCls}>
                    <StatusPill on={!!c.is_published} onLabel={t('admin.published')} offLabel={draftLabel} />
                  </td>
                  <td className={cx(tdCls, 'text-right')}>
                    <div className="flex items-center justify-end gap-0.5">
                      <Link to={`${scope.base}/laboratoriyalar/yangi?kurs=${c.id}`} className={iconLinkCls} aria-label={t('adminUi.teach.addLab', { name: c.title_uz })} title={t('adminUi.teach.addLab', { name: c.title_uz })}>
                        <Icon name="plus" className="size-4" />
                      </Link>
                      <IconButton icon="edit" label={t('adminUi.common.editItem', { name: c.title_uz })} onClick={() => open(c)} />
                      {canDelete(c) && <IconButton icon="trash" tone="danger" label={t('adminUi.common.deleteItem', { name: c.title_uz })} onClick={() => remove(c.id, c.title_uz, false)} />}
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
          icon="layers"
          title={editing === 'new' ? t('adminUi.courses.formNew') : t('adminUi.courses.formEdit')}
          subtitle={editing === 'new' ? undefined : form.title_uz}
          onClose={() => setEditing(null)}
          onSubmit={save}
          footer={
            <>
              {editing !== 'new' && canDelete(editingCourse) && (
                <Button variant="danger" onClick={() => remove(editing, form.title_uz, true)}>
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
          <FieldGroup title={t('adminUi.courses.sections.basics')}>
            <Field label={t('admin.fields.titleUz')}>
              <Input required value={form.title_uz} onChange={(e) => setForm({ ...form, title_uz: e.target.value })} />
            </Field>
            <Field label={t('admin.fields.titleRu')}>
              <Input value={form.title_ru} onChange={(e) => setForm({ ...form, title_ru: e.target.value })} />
            </Field>
            <Field label={t('admin.fields.descriptionUz')}>
              <Textarea rows={3} value={form.description_uz} onChange={(e) => setForm({ ...form, description_uz: e.target.value })} />
            </Field>
            <Field label={t('admin.fields.descriptionRu')}>
              <Textarea rows={3} value={form.description_ru} onChange={(e) => setForm({ ...form, description_ru: e.target.value })} />
            </Field>
          </FieldGroup>
          <FieldGroup title={scope.teacher ? t('adminUi.teach.sectionPlacement') : t('adminUi.courses.sections.placement')}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t('admin.fields.category')}>
                {/* Kategoriya katalogdan tanlanadi (config/catalog.ts); bazaga o'zbekcha nom yoziladi */}
                <Select required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  <option value="">{t('adminUi.courses.categoryPick')}</option>
                  {form.category && !catalogValues.has(normCategory(form.category)) && (
                    <option value={form.category}>{t('adminUi.courses.categoryLegacy', { name: form.category })}</option>
                  )}
                  {cat.all
                    .filter((g) => g.directions.length > 0)
                    .map((g) => (
                      <optgroup key={g.id} label={g.label}>
                        {g.directions.map((d) => (
                          <option key={d.id} value={d.value}>{d.label}</option>
                        ))}
                      </optgroup>
                    ))}
                </Select>
              </Field>
              <Field label={t('admin.fields.slug')}>
                <Input value={form.slug} disabled={editing !== 'new'} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="python-asoslari" />
              </Field>
            </div>
            {!scope.teacher && (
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
            )}
            {!scope.teacher && (
              <Field label={t('adminUi.courses.price')} hint={t('adminUi.courses.priceHint')}>
                <Input type="number" min={0} step={1000} inputMode="numeric" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="0" />
              </Field>
            )}
          </FieldGroup>
          <FieldGroup title={scope.teacher ? t('adminUi.teach.sectionLook') : t('adminUi.courses.sections.look')}>
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <Field label={t('admin.fields.coverUrl')}>
                  <Input value={form.cover_url} aria-invalid={badField === 'cover_url' || undefined} onChange={(e) => setForm({ ...form, cover_url: e.target.value })} placeholder="https://..." />
                </Field>
              </div>
              {form.cover_url && <img src={form.cover_url} alt={t('adminUi.courses.coverPreview')} className="mt-6 size-[46px] shrink-0 rounded-xl bg-ink-800 object-cover" />}
            </div>
            {scope.teacher ? (
              // E'lon qilish adminda: o'qituvchiga faqat hozirgi holat ko'rsatiladi
              <p className="rounded-2xl bg-ink-950/80 px-3.5 py-3 text-sm text-ink-300">{form.is_published ? t('adminUi.teach.coursePublishedHint') : t('adminUi.teach.courseDraftHint')}</p>
            ) : (
              <Toggle checked={form.is_published} onChange={(v) => setForm({ ...form, is_published: v })} label={t('admin.fields.isPublished')} />
            )}
          </FieldGroup>
          {err && <ErrorNote>{err}</ErrorNote>}
        </Modal>
      )}
      {dialog}
    </div>
  )
}
