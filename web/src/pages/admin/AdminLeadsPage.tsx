import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { apiPatch } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { formatPrice } from '../../lib/format'
import { LuFileText, LuMail } from 'react-icons/lu'

interface Lead {
  id: number
  kind: 'course' | 'contact'
  name: string
  phone: string
  message: string | null
  status: 'new' | 'contacted' | 'closed'
  created_at: string
  course_title: string | null
  course_price: number | null
  tg_username: string | null
}

const STATUSES = ['new', 'contacted', 'closed'] as const
const TONE = { new: 'bg-rose-300/40 text-ink-100', contacted: 'bg-sand-300/60 text-ink-100', closed: 'bg-ink-100/5 text-ink-500' }

export function AdminLeadsPage() {
  const { t } = useTranslation()
  const [filter, setFilter] = useState('')
  const { data, reload } = useApi<{ data: Lead[] }>(`/admin/leads${filter ? `?status=${filter}` : ''}`)

  const setStatus = async (id: number, status: string) => {
    await apiPatch(`/admin/leads/${id}`, { status }).catch(() => {})
    reload()
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-ink-100">{t('admin.nav.leads')}</h2>
        <div className="flex gap-1.5">
          {(['', ...STATUSES] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFilter(s)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${filter === s ? 'bg-brand-500 text-white' : 'border border-ink-100/10 text-ink-300 hover:text-ink-100'}`}
            >
              {s ? t(`admin.leads.status.${s}`) : t('admin.leads.all')}
            </button>
          ))}
        </div>
      </div>
      {data && data.data.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-ink-100/15 p-8 text-center text-ink-300">{t('admin.leads.empty')}</p>
      ) : (
        <ul className="mt-5 space-y-2">
          {data?.data.map((l) => (
            <li key={l.id} className="flex flex-col gap-3 rounded-2xl border border-ink-100/10 bg-ink-900 p-4 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-ink-100">
                  {l.name}
                  <a href={`tel:${l.phone.replace(/[^+\d]/g, '')}`} className="text-sm font-semibold text-brand-600 hover:underline">
                    {l.phone}
                  </a>
                  {l.tg_username && (
                    <a href={`https://t.me/${l.tg_username}`} target="_blank" rel="noreferrer" className="text-sm text-brand-600 hover:underline">
                      @{l.tg_username}
                    </a>
                  )}
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-500">
                  {l.kind === 'course' ? <LuFileText className="size-3.5 text-brand-600" aria-hidden="true" /> : <LuMail className="size-3.5 text-rose-500" aria-hidden="true" />}
                  {l.kind === 'course' ? `${l.course_title ?? '—'}${l.course_price ? ` · ${formatPrice(l.course_price)}` : ''}` : t('admin.leads.contact')} · {l.created_at.slice(0, 16)}
                </p>
                {l.message && <p className="mt-2 text-sm whitespace-pre-line text-ink-300">{l.message}</p>}
              </div>
              <select
                value={l.status}
                onChange={(e) => setStatus(l.id, e.target.value)}
                aria-label={t('admin.leads.all')}
                className={`rounded-full border-0 px-3 py-1.5 text-sm font-semibold ${TONE[l.status]}`}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {t(`admin.leads.status.${s}`)}
                  </option>
                ))}
              </select>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
