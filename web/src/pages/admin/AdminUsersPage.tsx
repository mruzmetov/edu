import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { apiPatch } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { useApi } from '../../lib/useApi'
import { Input, Select } from './ui'

interface UserRow {
  id: number
  first_name: string
  last_name: string | null
  username: string | null
  role: 'student' | 'teacher' | 'admin'
  is_blocked: number
  created_at: string
  last_login_at: string | null
}

export function AdminUsersPage() {
  const { t } = useTranslation()
  const { user: me } = useAuth()
  const [q, setQ] = useState('')
  const [role, setRole] = useState('')
  const { data, reload } = useApi<{ data: UserRow[] }>(`/admin/users?q=${encodeURIComponent(q)}&role=${role}`)

  const update = async (id: number, body: Record<string, unknown>) => {
    await apiPatch(`/admin/users/${id}`, body).catch(() => {})
    reload()
  }

  return (
    <div>
      <div className="flex flex-wrap gap-3">
        <Input className="max-w-sm" placeholder={t('admin.search')} value={q} onChange={(e) => setQ(e.target.value)} />
        <Select className="max-w-48" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="">{t('admin.role')}: *</option>
          {(['student', 'teacher', 'admin'] as const).map((r) => (
            <option key={r} value={r}>
              {t(`user.roles.${r}`)}
            </option>
          ))}
        </Select>
      </div>
      <div className="mt-5 overflow-x-auto rounded-2xl border border-ink-100/10">
        <table className="w-full text-left text-sm">
          <thead className="bg-ink-900 text-xs text-ink-500 uppercase">
            <tr>
              <th className="px-4 py-3">Ism</th>
              <th className="px-4 py-3">{t('admin.role')}</th>
              <th className="px-4 py-3">{t('admin.lastLogin')}</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100/5">
            {data?.data.map((u) => (
              <tr key={u.id} className={u.is_blocked ? 'opacity-50' : ''}>
                <td className="px-4 py-3">
                  <p className="font-semibold text-ink-100">
                    {u.first_name} {u.last_name}
                  </p>
                  {u.username && <p className="text-xs text-ink-500">@{u.username}</p>}
                </td>
                <td className="px-4 py-3">
                  <Select value={u.role} disabled={u.id === me?.id} onChange={(e) => update(u.id, { role: e.target.value })} className="py-1.5">
                    {(['student', 'teacher', 'admin'] as const).map((r) => (
                      <option key={r} value={r}>
                        {t(`user.roles.${r}`)}
                      </option>
                    ))}
                  </Select>
                </td>
                <td className="px-4 py-3 text-ink-300">{u.last_login_at ? new Date(u.last_login_at).toLocaleString('uz-UZ') : '—'}</td>
                <td className="px-4 py-3 text-right">
                  {u.id !== me?.id && (
                    <button type="button" onClick={() => update(u.id, { isBlocked: !u.is_blocked })} className="text-sm font-semibold text-red-600 hover:underline">
                      {u.is_blocked ? t('admin.unblock') : t('admin.block')}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
