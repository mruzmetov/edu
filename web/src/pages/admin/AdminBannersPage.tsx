import { useMemo, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { apiDelete, apiPost, apiPut } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { isoToLocalInput, localInputToIso } from '../../lib/dates'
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
  Select,
  StatusPill,
  TableCard,
  Toggle,
  Toolbar,
  errorField,
  errorMessage,
  norm,
  tdCls,
  thCls,
  theadCls,
  trCls,
  useConfirm,
  useCountLabel,
} from './ui'

interface BannerRow {
  id: number
  placement: 'hero' | 'login'
  badge_uz: string | null
  title_uz: string
  title_ru: string | null
  badge_ru: string | null
  subtitle_uz: string | null
  subtitle_ru: string | null
  cta_uz: string | null
  cta_ru: string | null
  /** Ko'rsatish muddati (UTC, "YYYY-MM-DD HH:MM:SS"); NULL = cheklanmagan */
  starts_at: string | null
  ends_at: string | null
  link_url: string | null
  image_url: string | null
  sort_order: number
  is_active: number
}

type Form = Omit<BannerRow, 'id' | 'is_active'> & { is_active: boolean }
const blank: Form = { placement: 'hero', badge_uz: '', badge_ru: '', title_uz: '', title_ru: '', subtitle_uz: '', subtitle_ru: '', cta_uz: '', cta_ru: '', link_url: '', image_url: '', starts_at: '', ends_at: '', sort_order: 0, is_active: true }

/** Bazadagi UTC vaqt ("YYYY-MM-DD HH:MM:SS") -> ISO; forma maydoni Toshkent vaqtida ko'rsatiladi */
const dbToIso = (v: string | null) => (v ? (/[TZ]/.test(v) ? v : `${v.replace(' ', 'T')}Z`) : null)

/** Banner hozir ko'rsatilyaptimi: muddati boshlanmagan yoki tugagan bo'lsa faol bo'lsa ham saytda chiqmaydi */
function periodState(b: { starts_at: string | null; ends_at: string | null }): 'scheduled' | 'expired' | null {
  const now = Date.now()
  const start = b.starts_at ? Date.parse(dbToIso(b.starts_at)!) : NaN
  const end = b.ends_at ? Date.parse(dbToIso(b.ends_at)!) : NaN
  if (!Number.isNaN(end) && end <= now) return 'expired'
  if (!Number.isNaN(start) && start > now) return 'scheduled'
  return null
}

type PlacementFilter = 'all' | 'hero' | 'login'

/** Banner qanday ko'rinishini taxminiy ko'rsatuvchi kichik oldindan ko'rish */
function BannerPreview({ form }: { form: Form }) {
  const { t } = useTranslation()
  return (
    <div className="relative overflow-hidden rounded-2xl bg-brand-gradient p-5 text-white">
      {form.image_url && <img src={form.image_url} alt="" className="absolute inset-y-0 right-0 h-full w-2/5 object-cover opacity-35" />}
      <div className="relative max-w-[75%]">
        {form.badge_uz && <Badge tone="onDark">{form.badge_uz}</Badge>}
        <p className="mt-2 text-lg leading-snug font-extrabold">{form.title_uz || t('adminUi.banners.previewTitle')}</p>
        {form.subtitle_uz && <p className="mt-1 text-sm text-white/80">{form.subtitle_uz}</p>}
        {form.cta_uz && (
          <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-brand-deep">
            {form.cta_uz}
            <Icon name="arrowRight" className="size-3.5" />
          </span>
        )}
      </div>
    </div>
  )
}

export function AdminBannersPage() {
  const { t } = useTranslation()
  const { data, error, loading, reload } = useApi<{ data: BannerRow[] }>('/admin/banners')
  const [editing, setEditing] = useState<number | 'new' | null>(null)
  const [form, setForm] = useState<Form>(blank)
  const [err, setErr] = useState<string | null>(null)
  const [listErr, setListErr] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [placement, setPlacement] = useState<PlacementFilter>('all')
  const { confirm, dialog } = useConfirm()
  const countLabel = useCountLabel()

  const rows = useMemo(() => data?.data ?? [], [data])
  const heroCount = rows.filter((b) => b.placement === 'hero').length
  const shown = useMemo(() => {
    const needle = norm(q)
    return rows.filter(
      (b) => (placement === 'all' || b.placement === placement) && (!needle || norm(b.title_uz).includes(needle) || norm(b.badge_uz).includes(needle) || norm(b.subtitle_uz).includes(needle)),
    )
  }, [rows, q, placement])

  const open = (b?: BannerRow) => {
    setErr(null)
    setEditing(b ? b.id : 'new')
    setForm(b ? { ...b, is_active: !!b.is_active, starts_at: isoToLocalInput(dbToIso(b.starts_at)), ends_at: isoToLocalInput(dbToIso(b.ends_at)) } : blank)
  }
  const [badField, setBadField] = useState<string | null>(null)
  const f = (k: keyof Form) => ({
    'aria-invalid': badField === k || undefined,
    value: (form[k] as string | number | null) ?? '',
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value }),
  })

  async function save(e: FormEvent) {
    e.preventDefault()
    try {
      // Bo'sh muddat = cheklanmagan; server bo'sh satrni NULL deb oladi
      const body = { ...form, sort_order: Number(form.sort_order), starts_at: localInputToIso(form.starts_at ?? '') ?? '', ends_at: localInputToIso(form.ends_at ?? '') ?? '' }
      if (editing === 'new') await apiPost('/admin/banners', body)
      else await apiPut(`/admin/banners/${editing}`, body)
      setEditing(null)
      setBadField(null)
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
      await apiDelete(`/admin/banners/${id}`)
      if (fromForm) setEditing(null)
      reload()
    } catch (x) {
      if (fromForm) setErr(errorMessage(x))
      else setListErr(errorMessage(x))
    }
  }

  const placementLabel = (p: BannerRow['placement']) => (p === 'hero' ? t('admin.placementHero') : t('admin.placementLogin'))

  return (
    <div className="space-y-6">
      <PanelPageHeader
        eyebrow={t('adminUi.groups.site')}
        title={t('admin.nav.banners')}
        subtitle={data ? `${t('adminUi.banners.subtitle')} · ${t('adminUi.common.total', { count: rows.length })}` : t('adminUi.banners.subtitle')}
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
          label={t('adminUi.banners.placementFilter')}
          value={placement}
          onChange={setPlacement}
          options={[
            { value: 'all', label: t('adminUi.common.all'), count: rows.length },
            { value: 'hero', label: t('admin.placementHero'), count: heroCount },
            { value: 'login', label: t('admin.placementLogin'), count: rows.length - heroCount },
          ]}
        />
      </Toolbar>

      {listErr && <ErrorNote>{listErr}</ErrorNote>}
      {error != null && <ErrorNote>{errorMessage(error)}</ErrorNote>}

      {loading && !data ? (
        <ListSkeleton rows={3} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon="image"
          title={t('adminUi.banners.emptyTitle')}
          text={t('adminUi.banners.emptyText')}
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
          <table className="w-full min-w-[680px] text-sm">
            <thead className={theadCls}>
              <tr>
                <th scope="col" className={thCls}>
                  {t('adminUi.banners.colBanner')}
                </th>
                <th scope="col" className={thCls}>
                  {t('admin.fields.placement')}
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
              {shown.map((b) => (
                <tr key={b.id} className={trCls}>
                  <td className={tdCls}>
                    <div className="flex items-center gap-3">
                      {b.image_url ? (
                        <img src={b.image_url} alt="" loading="lazy" className="h-10 w-16 shrink-0 rounded-xl bg-ink-800 object-cover" />
                      ) : (
                        <span className="grid h-10 w-16 shrink-0 place-items-center rounded-xl bg-brand-gradient text-white" aria-hidden="true">
                          <Icon name="image" className="size-4" />
                        </span>
                      )}
                      <div className="min-w-0">
                        <button type="button" onClick={() => open(b)} className="block max-w-[360px] truncate text-left font-semibold text-ink-100 hover:text-brand-700">
                          {b.title_uz}
                        </button>
                        <p className="truncate text-xs text-ink-500">{[b.badge_uz, b.cta_uz].filter(Boolean).join(' · ') || b.link_url || '—'}</p>
                      </div>
                    </div>
                  </td>
                  <td className={tdCls}>
                    <div className="flex items-center gap-2 whitespace-nowrap">
                      <Badge tone={b.placement === 'hero' ? 'brand' : 'amber'} className="normal-case tracking-normal">
                        <Icon name={b.placement === 'hero' ? 'home' : 'user'} className="size-3.5" />
                        {placementLabel(b.placement)}
                      </Badge>
                      <span className="text-xs text-ink-500 tabular-nums">#{b.sort_order}</span>
                    </div>
                  </td>
                  <td className={tdCls}>
                    <span className="inline-flex flex-col items-start gap-1">
                      <StatusPill on={!!b.is_active} onLabel={t('admin.active')} offLabel={t('admin.draft')} />
                      {/* Faol, lekin muddati tufayli saytda ko'rinmayotgan banner */}
                      {!!b.is_active && periodState(b) && (
                        <Badge tone={periodState(b) === 'expired' ? 'rose' : 'amber'} className="normal-case tracking-normal">
                          <Icon name="clock" className="size-3.5" />
                          {t(`adminUi.banners.period.${periodState(b)}`)}
                        </Badge>
                      )}
                    </span>
                  </td>
                  <td className={cx(tdCls, 'text-right')}>
                    <div className="flex items-center justify-end gap-0.5">
                      <IconButton icon="edit" label={t('adminUi.common.editItem', { name: b.title_uz })} onClick={() => open(b)} />
                      <IconButton icon="trash" tone="danger" label={t('adminUi.common.deleteItem', { name: b.title_uz })} onClick={() => remove(b.id, b.title_uz, false)} />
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
          icon="image"
          size="lg"
          title={editing === 'new' ? t('adminUi.banners.formNew') : t('adminUi.banners.formEdit')}
          subtitle={editing === 'new' ? undefined : form.title_uz}
          onClose={() => setEditing(null)}
          onSubmit={save}
          footer={
            <>
              {editing !== 'new' && (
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
          <div>
            <p className="mb-2 text-[11px] font-bold tracking-[0.12em] text-ink-500 uppercase">{t('adminUi.banners.preview')}</p>
            <BannerPreview form={form} />
          </div>
          <FieldGroup title={t('adminUi.banners.sections.placement')}>
            <div className="grid gap-3 sm:grid-cols-2">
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
            <Toggle checked={form.is_active} onChange={(v) => setForm({ ...form, is_active: v })} label={t('admin.fields.isActive')} />
          </FieldGroup>
          <FieldGroup title={t('adminUi.banners.sections.content')}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t('admin.fields.badge')}>
                <Input {...f('badge_uz')} placeholder="Attestatsiya" />
              </Field>
              <Field label={t('adminUi.banners.badgeRu')}>
                <Input lang="ru" {...f('badge_ru')} placeholder="Аттестация" />
              </Field>
            </div>
            <Field label={t('admin.fields.titleUz')}>
              <Input required {...f('title_uz')} />
            </Field>
            <Field label={t('admin.fields.titleRu')}>
              <Input lang="ru" {...f('title_ru')} />
            </Field>
            <Field label={t('admin.fields.subtitle')}>
              <Input {...f('subtitle_uz')} />
            </Field>
            <Field label={t('adminUi.banners.subtitleRu')} hint={t('adminUi.banners.ruHint')}>
              <Input lang="ru" {...f('subtitle_ru')} />
            </Field>
          </FieldGroup>
          <FieldGroup title={t('adminUi.banners.sections.period')}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t('adminUi.banners.startsAt')}>
                <Input type="datetime-local" {...f('starts_at')} />
              </Field>
              <Field label={t('adminUi.banners.endsAt')}>
                <Input type="datetime-local" {...f('ends_at')} />
              </Field>
            </div>
            <p className="text-xs text-ink-500">{t('adminUi.banners.periodHint')}</p>
          </FieldGroup>
          <FieldGroup title={t('adminUi.banners.sections.link')}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t('admin.fields.cta')}>
                <Input {...f('cta_uz')} placeholder="Batafsil" />
              </Field>
              <Field label={t('adminUi.banners.ctaRu')}>
                <Input lang="ru" {...f('cta_ru')} placeholder="Подробнее" />
              </Field>
              <Field label={t('admin.fields.link')}>
                <Input {...f('link_url')} placeholder="/attestatsiya" />
              </Field>
            </div>
            <Field label={t('admin.fields.image')}>
              <Input {...f('image_url')} placeholder="https://..." />
            </Field>
          </FieldGroup>
          {err && <ErrorNote>{err}</ErrorNote>}
        </Modal>
      )}
      {dialog}
    </div>
  )
}
