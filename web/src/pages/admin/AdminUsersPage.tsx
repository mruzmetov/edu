import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { apiPatch } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { useApi } from '../../lib/useApi'
import { PanelPageHeader } from '../../components/layout/PanelPageHeader'
import { Avatar, Badge, Button as UiButton, EmptyState, ErrorNote, cx } from '../../components/ui'
import { Icon } from '../../components/icons/Icon'
import { UserCoursesModal } from './AccessGrant'
import { FilterChips, IconButton, ListSkeleton, Pager, SearchField, Select, TableCard, Toolbar, errorMessage, formatDate, tdCls, thCls, theadCls, trCls, useConfirm } from './ui'

interface UserRow {
  id: number
  telegram_id: number | null
  first_name: string
  last_name: string | null
  username: string | null
  role: 'student' | 'teacher' | 'admin'
  is_blocked: number
  created_at: string
  last_login_at: string | null
  /** Telegram profil rasmi versiyasi (bo'lsa rasm /api/avatar/:id dan olinadi) */
  photo_v: string | null
}

const ROLES = ['student', 'teacher', 'admin'] as const

export function AdminUsersPage() {
  const { t } = useTranslation()
  const { user: me } = useAuth()
  const [q, setQ] = useState('')
  const [role, setRole] = useState('')
  /** Kurslari oynasi ochilgan foydalanuvchi */
  const [coursesOf, setCoursesOf] = useState<{ id: number; name: string } | null>(null)
  const [page, setPage] = useState(1)
  // Yozish paytida har harfga so'rov ketmasin: qidiruv biroz kechiktirib yuboriladi
  const [query, setQuery] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(q.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [q])
  const { data, error, loading, reload } = useApi<{ data: UserRow[]; page: number; pages: number; total: number; blocked: number }>(
    `/admin/users?q=${encodeURIComponent(query)}&role=${role}&page=${page}`,
  )
  const [actionErr, setActionErr] = useState<string | null>(null)
  const { confirm, dialog } = useConfirm()

  /** O'zgartirish faqat tasdiqdan keyin yuboriladi; xato bo'lsa sahifada ko'rsatiladi */
  const update = async (body: Record<string, unknown>, question: string, opts: Parameters<typeof confirm>[1]) => {
    if (!(await confirm(question, opts))) return
    setActionErr(null)
    try {
      await apiPatch(`/admin/users/${(body as { id: number }).id}`, body)
    } catch (e) {
      setActionErr(errorMessage(e))
    }
    reload()
  }
  const changeRole = (u: UserRow, name: string, next: string) =>
    update({ id: u.id, role: next }, t('adminUi.users.confirmRole', { name }), {
      detail: `${t(`user.roles.${u.role}`)} → ${t(`user.roles.${next}`)}\n${t(`adminUi.users.roleEffect.${next}`)}`,
      confirmLabel: t('adminUi.users.confirmRoleYes'),
      icon: 'users',
      tone: next === 'admin' ? 'danger' : 'brand',
    })
  const toggleBlock = (u: UserRow, name: string) =>
    u.is_blocked
      ? update({ id: u.id, isBlocked: false }, t('adminUi.users.confirmUnblock', { name }), { detail: t('adminUi.users.unblockEffect'), confirmLabel: t('admin.unblock'), icon: 'check', tone: 'brand' })
      : update({ id: u.id, isBlocked: true }, t('adminUi.users.confirmBlock', { name }), { detail: t('adminUi.users.blockEffect'), confirmLabel: t('admin.block'), icon: 'shield', tone: 'danger' })

  const rows = data?.data ?? []
  const total = data?.total ?? 0
  const blocked = data?.blocked ?? 0

  return (
    <div className="space-y-6">
      <PanelPageHeader
        eyebrow={t('adminUi.groups.access')}
        title={t('admin.nav.users')}
        subtitle={
          data
            ? `${t('adminUi.users.subtitle')} · ${t('adminUi.common.total', { count: total })}${blocked ? ` · ${t('adminUi.users.blockedCount', { count: blocked })}` : ''}`
            : t('adminUi.users.subtitle')
        }
      />

      <Toolbar>
        <SearchField value={q} onChange={setQ} placeholder={t('adminUi.users.searchPlaceholder')} label={t('admin.search')} />
        <FilterChips
          label={t('adminUi.users.roleFilter')}
          value={role}
          onChange={(r) => {
            setRole(r)
            setPage(1)
          }}
          options={[{ value: '', label: t('adminUi.common.all') }, ...ROLES.map((r) => ({ value: r, label: t(`user.roles.${r}`) }))]}
        />
      </Toolbar>

      {error != null && <ErrorNote>{errorMessage(error)}</ErrorNote>}
      {actionErr && <ErrorNote>{actionErr}</ErrorNote>}

      {loading && !data ? (
        <ListSkeleton />
      ) : rows.length === 0 ? (
        <EmptyState icon="users" title={t('adminUi.users.emptyTitle')} text={t('adminUi.users.emptyText')} />
      ) : (
        <>
        <TableCard footer={rows.length === total ? t('adminUi.common.total', { count: total }) : t('adminUi.common.shown', { shown: rows.length, total })}>
          <table className={cx('w-full min-w-[760px] text-sm', loading && 'opacity-60 transition-opacity')} aria-busy={loading}>
            <thead className={theadCls}>
              <tr>
                <th scope="col" className={cx(thCls, 'px-3!')}>
                  {t('adminUi.users.colName')}
                </th>
                <th scope="col" className={cx(thCls, 'px-3!')}>
                  {t('admin.role')}
                </th>
                <th scope="col" className={cx(thCls, 'px-3!')}>
                  {t('adminUi.common.status')}
                </th>
                <th scope="col" className={cx(thCls, 'px-3!')}>
                  {t('admin.lastLogin')}
                </th>
                <th scope="col" className={cx(thCls, 'px-3!')}>
                  {t('adminUi.users.colJoined')}
                </th>
                <th scope="col" className={cx(thCls, 'px-3! text-right')}>
                  <span className="sr-only">{t('adminUi.common.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100/6">
              {data?.data.map((u) => {
                const name = `${u.first_name} ${u.last_name ?? ''}`.trim()
                const isMe = u.id === me?.id
                return (
                  <tr key={u.id} className={cx(trCls, u.is_blocked ? 'bg-ink-950/60' : '')}>
                    <td className={cx(tdCls, 'px-3!')}>
                      <div className={cx('flex items-center gap-3', u.is_blocked ? 'opacity-60' : '')}>
                        <Avatar name={u.first_name} src={u.photo_v ? `/api/avatar/${u.id}?v=${encodeURIComponent(u.photo_v)}` : null} className="size-10 text-sm" />
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 font-semibold text-ink-100">
                            <span className="truncate">{name}</span>
                            {isMe && <Badge tone="brand">{t('adminUi.users.you')}</Badge>}
                          </p>
                          <p className="truncate text-xs text-ink-500">
                            {u.username && <>@{u.username} · </>}
                            <span className="tabular-nums" title={t('adminUi.users.telegramId')}>
                              ID {u.telegram_id ?? '—'}
                            </span>
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className={cx(tdCls, 'px-3!')}>
                      <Select
                        value={u.role}
                        disabled={isMe}
                        aria-label={t('adminUi.users.roleFor', { name })}
                        onChange={(e) => void changeRole(u, name, e.target.value)}
                        className="w-auto min-w-32 py-1.5"
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {t(`user.roles.${r}`)}
                          </option>
                        ))}
                      </Select>
                    </td>
                    <td className={cx(tdCls, 'px-3!')}>
                      {u.is_blocked ? (
                        <Badge tone="danger" className="normal-case tracking-normal">
                          <Icon name="shield" className="size-3.5" />
                          {t('adminUi.users.blocked')}
                        </Badge>
                      ) : (
                        <Badge tone="success" className="normal-case tracking-normal">
                          <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                          {t('admin.active')}
                        </Badge>
                      )}
                    </td>
                    <td className={cx(tdCls, 'px-3! whitespace-nowrap text-ink-300')}>{formatDate(u.last_login_at)}</td>
                    <td className={cx(tdCls, 'px-3! whitespace-nowrap text-ink-500')}>{formatDate(u.created_at, false)}</td>
                    <td className={cx(tdCls, 'px-3! text-right')}>
                      <span className="inline-flex items-center justify-end gap-1">
                      <IconButton icon="layers" label={t('adminUi.access.openFor', { name })} onClick={() => setCoursesOf({ id: u.id, name })} />
                      {!isMe && (
                        <UiButton
                          size="sm"
                          variant={u.is_blocked ? 'soft' : 'danger'}
                          aria-label={`${u.is_blocked ? t('admin.unblock') : t('admin.block')}: ${name}`}
                          onClick={() => void toggleBlock(u, name)}
                        >
                          <Icon name={u.is_blocked ? 'check' : 'shield'} className="size-3.5" />
                          {u.is_blocked ? t('admin.unblock') : t('admin.block')}
                        </UiButton>
                      )}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </TableCard>
        <Pager page={data?.page ?? page} pages={data?.pages ?? 1} onChange={setPage} busy={loading} />
        </>
      )}
      {dialog}
      {coursesOf && <UserCoursesModal user={coursesOf} onClose={() => setCoursesOf(null)} />}
    </div>
  )
}
