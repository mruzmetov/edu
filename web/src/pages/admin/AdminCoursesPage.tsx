import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { formatSum } from '../../../../shared/money'
import { ApiError, apiDelete, apiPost, apiPut } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { useCatalog, normCategory } from '../../lib/catalog'
import { PanelPageHeader } from '../../components/layout/PanelPageHeader'
import { Badge, Button as UiButton, EmptyState, ErrorNote, cx } from '../../components/ui'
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
  ReviewPill,
  SearchField,
  Select,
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
  useNotePrompt,
  iconLinkCls,
  reviewState,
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
  student_count: number
  /** draft | review | returned | approved */
  review_status: string | null
  /** Admin qaytarganda yozgan izoh */
  review_note: string | null
}

type Status = 'all' | 'published' | 'review' | 'draft'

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
  const { ask, dialog: noteDialog } = useNotePrompt()
  const countLabel = useCountLabel()
  const [done, setDone] = useState<string | null>(null)

  const rows = useMemo(() => data?.data ?? [], [data])
  const published = rows.filter((c) => c.is_published).length
  const inReview = rows.filter((c) => reviewState(c) === 'review').length
  const teacherName = (id: number | null) => {
    const u = id ? teachers?.data.find((x) => x.id === id) : undefined
    return u ? `${u.first_name} ${u.last_name ?? ''}`.trim() : null
  }
  const shown = useMemo(() => {
    const needle = norm(q)
    return rows.filter(
      (c) =>
        (status === 'all' || (status === 'published' ? !!c.is_published : status === 'review' ? reviewState(c) === 'review' : !c.is_published && reviewState(c) !== 'review')) &&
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

  /**
   * O'chirish: tasdiqlash oynasi nimalar o'chishini aytadi (darslar, o'quvchilar yozuvi va natijalari).
   * O'quvchisi bor kursni server faqat aniq tasdiq (confirm) bilan o'chiradi; pullik kursni esa umuman o'chirmaydi.
   */
  async function remove(id: number, title: string, fromForm: boolean) {
    const c = rows.find((x) => x.id === id)
    const labs = c?.lab_count ?? 0
    const students = c?.student_count ?? 0
    const detail = [title, students > 0 ? t('adminUi.courses.deleteWithStudents', { labs, students }) : labs > 0 ? t('adminUi.courses.deleteWithLabs', { labs }) : t('adminUi.common.confirmHint')]
      .filter(Boolean)
      .join('\n')
    if (!(await confirm(t('admin.confirmDelete'), { detail }))) return
    setListErr(null)
    try {
      await apiDelete(`${scope.api}/courses/${id}`, { confirm: true })
      if (fromForm) setEditing(null)
      reload()
    } catch (x) {
      if (fromForm) setErr(errorMessage(x))
      else setListErr(errorMessage(x))
    }
  }

  /** Ro'yxatdagi tekshiruv amallari: xato ro'yxat tepasida, muvaffaqiyat qisqa xabar bilan ko'rsatiladi */
  async function act(run: () => Promise<unknown>, okText: string) {
    setListErr(null)
    setDone(null)
    try {
      await run()
      setDone(okText)
    } catch (x) {
      setListErr(x instanceof ApiError && x.code === 'course_no_labs' ? t('errors.course_no_labs') : errorMessage(x))
    }
    reload()
  }
  /** O'qituvchi: kursni admin tekshiruviga yuborish */
  const submit = (c: Course) => act(() => apiPost(`/teach/courses/${c.id}/submit`), t('adminUi.review.submitted', { name: c.title_uz }))
  /** Admin: tasdiqlash yoki qoralamani e'lon qilish (kurs saytga chiqadi). Oynada narx ham aytiladi: narxsiz kurs hammaga bepul ochiladi */
  const approve = async (c: Course) => {
    if (!(await confirm(t(reviewState(c) === 'review' ? 'adminUi.review.approveCourse' : 'adminUi.review.publishCourse', { name: c.title_uz }), { detail: `${t('adminUi.review.approveCourseHint')}\n${c.price ? t('adminUi.review.priceIs', { price: formatSum(c.price) }) : t('adminUi.review.priceFree')}`, confirmLabel: t(reviewState(c) === 'review' ? 'adminUi.review.approve' : 'adminUi.review.publish'), icon: 'check', tone: 'brand' }))) return
    await act(() => apiPost(`/admin/courses/${c.id}/review`, { action: 'approve' }), t('adminUi.review.coursePublished', { name: c.title_uz }))
  }
  /** Admin: izoh bilan o'qituvchiga qaytarish */
  const giveBack = async (c: Course) => {
    const note = await ask({ title: t('adminUi.review.returnTitle'), subtitle: c.title_uz, label: t('adminUi.review.noteLabel'), hint: t('adminUi.review.noteHint'), confirmLabel: t('adminUi.review.return'), required: true })
    if (note === null) return
    await act(() => apiPost(`/admin/courses/${c.id}/review`, { action: 'return', note }), t('adminUi.review.returned', { name: c.title_uz }))
  }

  const subtitle = scope.teacher ? t('adminUi.teach.coursesSubtitle') : t('adminUi.courses.subtitle')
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
            { value: 'review', label: t('adminUi.review.states.review'), count: inReview },
            { value: 'draft', label: t('admin.draft'), count: rows.length - published - inReview },
          ]}
        />
      </Toolbar>

      {listErr && <ErrorNote>{listErr}</ErrorNote>}
      {done && (
        <p role="status" className="flex items-center gap-2 rounded-2xl bg-emerald-500/12 px-4 py-2.5 text-sm font-semibold text-emerald-800">
          <Icon name="checkCircle" className="size-4" />
          {done}
        </p>
      )}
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
          <table className="w-full min-w-[800px] text-sm">
            <thead className={theadCls}>
              <tr>
                <th scope="col" className={thCls}>
                  {t('adminUi.courses.colCourse')}
                </th>
                <th scope="col" className={thCls}>
                  {t('adminUi.courses.colContent')}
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
                        <button type="button" onClick={() => open(c)} className="block max-w-[220px] truncate text-left font-semibold text-ink-100 hover:text-brand-700">
                          {c.title_uz}
                        </button>
                        <p className="max-w-[220px] truncate text-xs text-ink-500" title={`/${c.slug}`}>
                          /{c.slug}
                          {c.category && <> · {cat.labelOf(c.category)}</>}
                          {!!c.price && <span className="font-semibold text-brand-700"> · {formatSum(c.price)}</span>}
                        </p>
                        {!scope.teacher && (
                          <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-ink-300">
                            <Icon name="user" className="size-3.5 shrink-0 text-ink-500" />
                            {teacherName(c.teacher_id) ?? <span className="text-ink-500">{t('admin.fields.noTeacher')}</span>}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className={tdCls}>
                    <div className="flex items-center gap-1.5 whitespace-nowrap">
                      <Badge tone={c.lab_count > 0 ? 'brand' : 'neutral'} className="tabular-nums">
                        <Icon name="flask" className="size-3.5" />
                        <span aria-hidden="true">{c.lab_count}</span>
                        <span className="sr-only">{t('courses.labs', { count: c.lab_count })}</span>
                      </Badge>
                      {/* Kim nimani o'tgani: kurs o'quvchilari faolligi sahifasi */}
                      <Link
                        to={`${scope.base}/kurslar/${c.id}/oquvchilar`}
                        className="inline-flex items-center gap-1 rounded-full bg-ink-800 px-2.5 py-0.5 text-[11px] font-bold text-ink-300 tabular-nums transition hover:bg-brand-50 hover:text-brand-700"
                        aria-label={t('adminUi.students.openFor', { name: c.title_uz, count: c.student_count })}
                        title={t('adminUi.students.title')}
                      >
                        <Icon name="users" className="size-3.5" />
                        {c.student_count}
                      </Link>
                    </div>
                  </td>
                  <td className={tdCls}>
                    <ReviewPill state={reviewState(c)} note={c.review_note} />
                    {scope.teacher && !c.is_published && reviewState(c) !== 'review' && (
                      <UiButton size="sm" variant="soft" className="mt-1.5 flex whitespace-nowrap" onClick={() => void submit(c)}>
                        <Icon name="send" className="size-3.5" />
                        {t('adminUi.review.submit')}
                      </UiButton>
                    )}
                    {!scope.teacher && !c.is_published && reviewState(c) !== 'review' && (
                      <UiButton size="sm" variant="soft" className="mt-1.5 flex whitespace-nowrap" onClick={() => void approve(c)}>
                        <Icon name="globe" className="size-3.5" />
                        {t('adminUi.review.publish')}
                      </UiButton>
                    )}
                    {!scope.teacher && reviewState(c) === 'review' && (
                      <span className="mt-1.5 flex flex-wrap gap-1">
                        <UiButton size="sm" variant="soft" className="whitespace-nowrap" onClick={() => void approve(c)}>
                          <Icon name="check" className="size-3.5" />
                          {t('adminUi.review.approve')}
                        </UiButton>
                        <UiButton size="sm" variant="outline" className="whitespace-nowrap" onClick={() => void giveBack(c)}>
                          {t('adminUi.review.return')}
                        </UiButton>
                      </span>
                    )}
                  </td>
                  <td className={cx(tdCls, 'text-right')}>
                    <div className="flex items-center justify-end gap-0.5">
                      <a href={`/kurslar/${c.slug}`} target="_blank" rel="noreferrer" className={iconLinkCls} aria-label={t('adminUi.common.openItem', { name: c.title_uz })} title={t('adminUi.common.preview')}>
                        <Icon name="external" className="size-[18px]" />
                      </a>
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
              // E'lon qilish adminda: o'qituvchiga faqat hozirgi holat (va qaytarilgan bo'lsa admin izohi) ko'rsatiladi
              <div className="space-y-2 rounded-2xl bg-ink-950/80 px-3.5 py-3 text-sm text-ink-300">
                <p>{t(`adminUi.teach.courseHint.${editingCourse ? reviewState(editingCourse) : 'draft'}`)}</p>
                {editingCourse && reviewState(editingCourse) === 'returned' && editingCourse.review_note && (
                  <p className="rounded-xl border border-rose-500/25 bg-rose-300/20 px-3 py-2 text-ink-100">
                    <span className="block text-xs font-bold text-rose-700 uppercase">{t('adminUi.review.adminNote')}</span>
                    {editingCourse.review_note}
                  </p>
                )}
              </div>
            ) : (
              <div>
                <Toggle checked={form.is_published} onChange={(v) => setForm({ ...form, is_published: v })} label={t('admin.fields.isPublished')} />
                <p className="mt-2 text-xs text-ink-500">{t('adminUi.courses.publishHint')}</p>
              </div>
            )}
          </FieldGroup>
          {err && <ErrorNote>{err}</ErrorNote>}
        </Modal>
      )}
      {dialog}
      {noteDialog}
    </div>
  )
}
