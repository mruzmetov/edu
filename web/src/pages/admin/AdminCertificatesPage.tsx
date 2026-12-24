import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { apiPost } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { PanelPageHeader } from '../../components/layout/PanelPageHeader'
import { Badge, Button as UiButton, EmptyState, ErrorNote, cx } from '../../components/ui'
import { Icon } from '../../components/icons/Icon'
import { FilterChips, ListSkeleton, Pager, SearchField, TableCard, Toolbar, errorMessage, formatDate, iconLinkCls, tdCls, thCls, theadCls, trCls, useConfirm, useNotePrompt } from './ui'

interface CertRow {
  id: number
  code: string
  user_id: number
  /** Berilgan paytdagi ism va kurs nomi (keyin o'zgarsa ham sertifikatda shu qoladi) */
  full_name: string
  course_title_uz: string
  course_title_ru: string | null
  labs_count: number
  avg_score: number | null
  issued_at: string
  revoked_at: string | null
  revoke_note: string | null
  username: string | null
}

type Status = '' | 'valid' | 'revoked'

/** Admin: berilgan sertifikatlar ro'yxati, qidiruv, bekor qilish va tiklash */
export function AdminCertificatesPage() {
  const { t, i18n } = useTranslation()
  const [q, setQ] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<Status>('')
  const [page, setPage] = useState(1)
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(q.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [q])
  const { data, error, loading, reload } = useApi<{ data: CertRow[]; page: number; pages: number; total: number; all: number; revoked: number }>(
    `/admin/certificates?q=${encodeURIComponent(query)}&status=${status}&page=${page}`,
  )
  const [err, setErr] = useState<string | null>(null)
  const { confirm, dialog } = useConfirm()
  const { ask, dialog: noteDialog } = useNotePrompt()

  const run = async (call: () => Promise<unknown>) => {
    setErr(null)
    try {
      await call()
    } catch (e) {
      setErr(errorMessage(e))
    }
    reload()
  }
  const revoke = async (c: CertRow) => {
    const note = await ask({
      title: t('adminUi.certs.revokeTitle'),
      subtitle: `${c.full_name} · ${c.code}`,
      label: t('adminUi.certs.noteLabel'),
      hint: t('adminUi.certs.revokeHint'),
      confirmLabel: t('adminUi.certs.revoke'),
      icon: 'shield',
    })
    if (note === null) return
    await run(() => apiPost(`/admin/certificates/${c.id}/revoke`, { note }))
  }
  const restore = async (c: CertRow) => {
    if (!(await confirm(t('adminUi.certs.restoreTitle'), { detail: `${c.full_name} · ${c.code}\n${t('adminUi.certs.restoreHint')}`, confirmLabel: t('adminUi.certs.restore'), icon: 'check', tone: 'brand' }))) return
    await run(() => apiPost(`/admin/certificates/${c.id}/restore`))
  }

  const rows = data?.data ?? []
  const all = data?.all ?? 0
  const revoked = data?.revoked ?? 0
  const ru = i18n.language.startsWith('ru')

  return (
    <div className="space-y-6">
      <PanelPageHeader
        eyebrow={t('adminUi.groups.access')}
        title={t('admin.nav.certificates')}
        subtitle={data ? `${t('adminUi.certs.subtitle')} · ${t('adminUi.common.total', { count: all })}` : t('adminUi.certs.subtitle')}
      />

      <Toolbar>
        <SearchField value={q} onChange={setQ} placeholder={t('adminUi.certs.search')} label={t('adminUi.certs.search')} />
        <FilterChips
          label={t('adminUi.common.filterLabel')}
          value={status}
          onChange={(s) => {
            setStatus(s)
            setPage(1)
          }}
          options={[
            { value: '', label: t('adminUi.common.all'), count: all },
            { value: 'valid', label: t('adminUi.certs.valid'), count: all - revoked },
            { value: 'revoked', label: t('adminUi.certs.revoked'), count: revoked },
          ]}
        />
      </Toolbar>

      {error != null && <ErrorNote>{errorMessage(error)}</ErrorNote>}
      {err && <ErrorNote>{err}</ErrorNote>}

      {loading && !data ? (
        <ListSkeleton />
      ) : all === 0 ? (
        <EmptyState icon="award" title={t('adminUi.certs.emptyTitle')} text={t('adminUi.certs.emptyText')} />
      ) : rows.length === 0 ? (
        <EmptyState icon="search" title={t('adminUi.common.noResults')} text={t('adminUi.common.noResultsText')} />
      ) : (
        <>
          <TableCard footer={rows.length === (data?.total ?? 0) ? t('adminUi.common.total', { count: data?.total ?? 0 }) : t('adminUi.common.shown', { shown: rows.length, total: data?.total ?? 0 })}>
            <table className={cx('w-full min-w-[820px] text-sm', loading && 'opacity-60 transition-opacity')} aria-busy={loading}>
              <thead className={theadCls}>
                <tr>
                  <th scope="col" className={thCls}>
                    {t('adminUi.certs.colOwner')}
                  </th>
                  <th scope="col" className={thCls}>
                    {t('adminUi.certs.colCourse')}
                  </th>
                  <th scope="col" className={thCls}>
                    {t('adminUi.certs.colIssued')}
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
                {rows.map((c) => (
                  <tr key={c.id} className={cx(trCls, c.revoked_at ? 'bg-ink-950/60' : '')}>
                    <td className={tdCls}>
                      <p className="max-w-[240px] truncate font-semibold text-ink-100">{c.full_name}</p>
                      <p className="truncate font-mono text-xs text-ink-500">
                        {c.code}
                        {c.username && <span className="font-sans"> · @{c.username}</span>}
                      </p>
                    </td>
                    <td className={tdCls}>
                      <p className="max-w-[260px] truncate text-ink-100">{(ru && c.course_title_ru) || c.course_title_uz}</p>
                      <p className="text-xs text-ink-500">
                        {t('courses.labs', { count: c.labs_count })}
                        {c.avg_score !== null && <> · {Math.round(c.avg_score)}%</>}
                      </p>
                    </td>
                    <td className={cx(tdCls, 'whitespace-nowrap text-ink-300')}>{formatDate(c.issued_at, false)}</td>
                    <td className={tdCls}>
                      {c.revoked_at ? (
                        <span className="inline-flex max-w-[15rem] flex-col items-start gap-1">
                          <Badge tone="danger" className="normal-case tracking-normal">
                            <Icon name="shield" className="size-3.5" />
                            {t('adminUi.certs.revoked')}
                          </Badge>
                          <span className="text-xs text-ink-500">
                            {formatDate(c.revoked_at, false)}
                            {c.revoke_note && <> · {c.revoke_note}</>}
                          </span>
                        </span>
                      ) : (
                        <Badge tone="success" className="normal-case tracking-normal">
                          <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                          {t('adminUi.certs.valid')}
                        </Badge>
                      )}
                    </td>
                    <td className={cx(tdCls, 'text-right')}>
                      <span className="inline-flex items-center justify-end gap-1">
                        <a href={`/sertifikat/${c.code}`} target="_blank" rel="noreferrer" className={iconLinkCls} aria-label={t('adminUi.certs.open', { name: c.full_name })} title={t('adminUi.certs.openTitle')}>
                          <Icon name="external" className="size-[18px]" />
                        </a>
                        {c.revoked_at ? (
                          <UiButton size="sm" variant="soft" aria-label={`${t('adminUi.certs.restore')}: ${c.full_name}`} onClick={() => void restore(c)}>
                            <Icon name="check" className="size-3.5" />
                            {t('adminUi.certs.restore')}
                          </UiButton>
                        ) : (
                          <UiButton size="sm" variant="danger" aria-label={`${t('adminUi.certs.revoke')}: ${c.full_name}`} onClick={() => void revoke(c)}>
                            <Icon name="shield" className="size-3.5" />
                            {t('adminUi.certs.revoke')}
                          </UiButton>
                        )}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableCard>
          <Pager page={data?.page ?? page} pages={data?.pages ?? 1} onChange={setPage} busy={loading} />
        </>
      )}
      {dialog}
      {noteDialog}
    </div>
  )
}
