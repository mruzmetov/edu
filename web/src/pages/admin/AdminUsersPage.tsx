import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { apiPatch } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { useApi } from '../../lib/useApi'
import { PanelPageHeader } from '../../components/layout/PanelPageHeader'
import { Avatar, Badge, Button as UiButton, EmptyState, ErrorNote, cx } from '../../components/ui'
import { Icon } from '../../components/icons/Icon'
import { UserCoursesModal } from './AccessGrant'
import { FilterChips, IconButton, ListSkeleton, SearchField, Select, TableCard, Toolbar, errorMessage, formatDate, tdCls, thCls, theadCls, trCls } from './ui'

interface UserRow {
  id: number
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
  const { data, error, loading, reload } = useApi<{ data: UserRow[] }>(`/admin/users?q=${encodeURIComponent(q)}&role=${role}`)

  const update = async (id: number, body: Record<string, unknown>) => {
    await apiPatch(`/admin/users/${id}`, body).catch(() => {})
    reload()
  }

  const rows = data?.data ?? []
  const blocked = rows.filter((u) => u.is_blocked).length

  return (
    <div className="space-y-6">
      <PanelPageHeader
        eyebrow={t('adminUi.groups.access')}
        title={t('admin.nav.users')}
        subtitle={
          data
            ? `${t('adminUi.users.subtitle')} · ${t('adminUi.common.total', { count: rows.length })}${blocked ? ` · ${t('adminUi.users.blockedCount', { count: blocked })}` : ''}`
            : t('adminUi.users.subtitle')
        }
      />

      <Toolbar>
        <SearchField value={q} onChange={setQ} placeholder={t('admin.search')} label={t('admin.search')} />
        <FilterChips
          label={t('adminUi.users.roleFilter')}
          value={role}
          onChange={setRole}
          options={[{ value: '', label: t('adminUi.common.all') }, ...ROLES.map((r) => ({ value: r, label: t(`user.roles.${r}`) }))]}
        />
      </Toolbar>

      {error != null && <ErrorNote>{errorMessage(error)}</ErrorNote>}

      {loading && !data ? (
        <ListSkeleton />
      ) : rows.length === 0 ? (
        <EmptyState icon="users" title={t('adminUi.users.emptyTitle')} text={t('adminUi.users.emptyText')} />
      ) : (
        <TableCard footer={t('adminUi.common.total', { count: rows.length })}>
          <table className={cx('w-full min-w-[760px] text-sm', loading && 'opacity-60 transition-opacity')} aria-busy={loading}>
            <thead className={theadCls}>
              <tr>
                <th scope="col" className={thCls}>
                  {t('adminUi.users.colName')}
                </th>
                <th scope="col" className={thCls}>
                  {t('admin.role')}
                </th>
                <th scope="col" className={thCls}>
                  {t('adminUi.common.status')}
                </th>
                <th scope="col" className={thCls}>
                  {t('admin.lastLogin')}
                </th>
                <th scope="col" className={thCls}>
                  {t('adminUi.users.colJoined')}
                </th>
                <th scope="col" className={cx(thCls, 'text-right')}>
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
                    <td className={tdCls}>
                      <div className={cx('flex items-center gap-3', u.is_blocked ? 'opacity-60' : '')}>
                        <Avatar name={u.first_name} src={u.photo_v ? `/api/avatar/${u.id}?v=${encodeURIComponent(u.photo_v)}` : null} className="size-10 text-sm" />
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 font-semibold text-ink-100">
                            <span className="truncate">{name}</span>
                            {isMe && <Badge tone="brand">{t('adminUi.users.you')}</Badge>}
                          </p>
                          {u.username && <p className="truncate text-xs text-ink-500">@{u.username}</p>}
                        </div>
                      </div>
                    </td>
                    <td className={tdCls}>
                      <Select
                        value={u.role}
                        disabled={isMe}
                        aria-label={t('adminUi.users.roleFor', { name })}
                        onChange={(e) => update(u.id, { role: e.target.value })}
                        className="w-auto min-w-36 py-1.5"
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {t(`user.roles.${r}`)}
                          </option>
                        ))}
                      </Select>
                    </td>
                    <td className={tdCls}>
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
                    <td className={cx(tdCls, 'whitespace-nowrap text-ink-300')}>{formatDate(u.last_login_at)}</td>
                    <td className={cx(tdCls, 'whitespace-nowrap text-ink-500')}>{formatDate(u.created_at, false)}</td>
                    <td className={cx(tdCls, 'text-right')}>
                      <span className="inline-flex items-center justify-end gap-1">
                      <IconButton icon="layers" label={t('adminUi.access.openFor', { name })} onClick={() => setCoursesOf({ id: u.id, name })} />
                      {!isMe && (
                        <UiButton
                          size="sm"
                          variant={u.is_blocked ? 'soft' : 'danger'}
                          aria-label={`${u.is_blocked ? t('admin.unblock') : t('admin.block')}: ${name}`}
                          onClick={() => update(u.id, { isBlocked: !u.is_blocked })}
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
      )}
      {coursesOf && <UserCoursesModal user={coursesOf} onClose={() => setCoursesOf(null)} />}
    </div>
  )
}
