import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { apiDelete } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { PanelPageHeader } from '../../components/layout/PanelPageHeader'
import { ButtonLink, EmptyState, ErrorNote, Badge, cx } from '../../components/ui'
import { Icon } from '../../components/icons/Icon'
import {
  FilterChips,
  IconButton,
  Initials,
  ListSkeleton,
  SearchField,
  StatusPill,
  TableCard,
  Toolbar,
  errorMessage,
  formatDate,
  iconLinkCls,
  norm,
  tdCls,
  thCls,
  theadCls,
  toneFor,
  trCls,
  useConfirm,
  useCountLabel,
} from './ui'
import { useScope } from './scope'

interface Row {
  id: number
  title_uz: string
  course_title: string | null
  is_published: number
  youtube_id: string | null
  presentation_url: string | null
  question_count: number
  updated_at: string
}

type Status = 'all' | 'published' | 'draft'

/** Tarkib belgisi: bor bo'lsa binafsha, yo'q bo'lsa xira */
function ContentDot({ on, icon, label }: { on: boolean; icon: 'play' | 'slides'; label: string }) {
  return (
    <span title={label} className={cx('grid size-8 place-items-center rounded-xl', on ? 'bg-brand-50 text-brand-600' : 'bg-ink-800 text-ink-500/60')}>
      <Icon name={icon} className="size-4" />
      <span className="sr-only">{label}</span>
    </span>
  )
}

export function AdminLabsPage() {
  const { t } = useTranslation()
  const scope = useScope()
  const { data, error, loading, reload } = useApi<{ data: Row[] }>(`${scope.api}/labs`)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<Status>('all')
  const [err, setErr] = useState<string | null>(null)
  const { confirm, dialog } = useConfirm()
  const countLabel = useCountLabel()

  const rows = useMemo(() => data?.data ?? [], [data])
  const published = rows.filter((r) => r.is_published).length
  const shown = useMemo(() => {
    const needle = norm(q)
    return rows.filter(
      (r) =>
        (status === 'all' || (status === 'published' ? !!r.is_published : !r.is_published)) &&
        (!needle || norm(r.title_uz).includes(needle) || norm(r.course_title).includes(needle)),
    )
  }, [rows, q, status])

  async function remove(r: Row) {
    if (!(await confirm(t('admin.confirmDelete'), { detail: r.title_uz }))) return
    setErr(null)
    try {
      await apiDelete(`${scope.api}/labs/${r.id}`)
      reload()
    } catch (x) {
      setErr(errorMessage(x))
    }
  }

  const subtitle = scope.teacher ? t('adminUi.teach.labsSubtitle') : t('adminUi.labs.subtitle')

  return (
    <div className="space-y-6">
      <PanelPageHeader
        eyebrow={t('adminUi.groups.content')}
        title={scope.teacher ? t('adminUi.teach.nav.labs') : t('admin.nav.labs')}
        subtitle={data ? `${subtitle} · ${t('adminUi.common.total', { count: rows.length })}` : subtitle}
        actions={
          <ButtonLink to={`${scope.base}/laboratoriyalar/yangi`}>
            <Icon name="plus" className="size-4" />
            {t('admin.new')}
          </ButtonLink>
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
            { value: 'published', label: t('admin.published'), count: published },
            { value: 'draft', label: t('admin.draft'), count: rows.length - published },
          ]}
        />
      </Toolbar>

      {err && <ErrorNote>{err}</ErrorNote>}
      {error != null && <ErrorNote>{errorMessage(error)}</ErrorNote>}

      {loading && !data ? (
        <ListSkeleton />
      ) : rows.length === 0 ? (
        <EmptyState
          icon="flask"
          title={t('adminUi.labs.emptyTitle')}
          text={scope.teacher ? t('adminUi.teach.labsEmptyText') : t('adminUi.labs.emptyText')}
          action={
            <ButtonLink to={`${scope.base}/laboratoriyalar/yangi`}>
              <Icon name="plus" className="size-4" />
              {t('admin.new')}
            </ButtonLink>
          }
        />
      ) : shown.length === 0 ? (
        <EmptyState icon="search" title={t('adminUi.common.noResults')} text={t('adminUi.common.noResultsText')} />
      ) : (
        <TableCard footer={countLabel(shown.length, rows.length)}>
          <table className="w-full min-w-[760px] text-sm">
            <thead className={theadCls}>
              <tr>
                <th scope="col" className={thCls}>
                  {t('adminUi.labs.colLab')}
                </th>
                <th scope="col" className={thCls}>
                  {t('adminUi.labs.colContent')}
                </th>
                <th scope="col" className={thCls}>
                  {t('adminUi.common.status')}
                </th>
                <th scope="col" className={thCls}>
                  {t('adminUi.common.updated')}
                </th>
                <th scope="col" className={cx(thCls, 'text-right')}>
                  <span className="sr-only">{t('adminUi.common.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100/6">
              {shown.map((r) => (
                <tr key={r.id} className={trCls}>
                  <td className={tdCls}>
                    <div className="flex items-center gap-3">
                      <Initials text={r.title_uz.slice(0, 1)} tone={toneFor(r.id)} />
                      <div className="min-w-0">
                        <Link to={`${scope.base}/laboratoriyalar/${r.id}`} className="block max-w-[320px] truncate font-semibold text-ink-100 hover:text-brand-700">
                          {r.title_uz}
                        </Link>
                        <p className="truncate text-xs text-ink-500">{r.course_title ?? t('admin.fields.noCourse')}</p>
                      </div>
                    </div>
                  </td>
                  <td className={tdCls}>
                    <div className="flex items-center gap-1.5">
                      <ContentDot on={!!r.youtube_id} icon="play" label={r.youtube_id ? t('adminUi.labs.hasVideo') : t('adminUi.labs.noVideo')} />
                      <ContentDot on={!!r.presentation_url} icon="slides" label={r.presentation_url ? t('adminUi.labs.hasSlides') : t('adminUi.labs.noSlides')} />
                      <Badge tone={r.question_count > 0 ? 'brand' : 'neutral'} className="ml-1 normal-case tracking-normal">
                        <Icon name="test" className="size-3.5" />
                        {t('adminUi.labs.questions', { count: r.question_count })}
                      </Badge>
                    </div>
                  </td>
                  <td className={tdCls}>
                    <StatusPill on={!!r.is_published} onLabel={t('admin.published')} offLabel={t('admin.draft')} />
                  </td>
                  <td className={cx(tdCls, 'whitespace-nowrap text-ink-500')}>{formatDate(r.updated_at, false)}</td>
                  <td className={cx(tdCls, 'text-right')}>
                    <div className="flex items-center justify-end gap-0.5">
                      <a href={`/lab/${r.id}`} target="_blank" rel="noreferrer" className={iconLinkCls} aria-label={t('adminUi.common.openItem', { name: r.title_uz })} title={t('adminUi.common.preview')}>
                        <Icon name="external" className="size-[18px]" />
                      </a>
                      <Link to={`${scope.base}/laboratoriyalar/${r.id}`} className={iconLinkCls} aria-label={t('adminUi.common.editItem', { name: r.title_uz })} title={t('admin.edit')}>
                        <Icon name="edit" className="size-[18px]" />
                      </Link>
                      <IconButton icon="trash" tone="danger" label={t('adminUi.common.deleteItem', { name: r.title_uz })} onClick={() => remove(r)} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableCard>
      )}
      {dialog}
    </div>
  )
}
