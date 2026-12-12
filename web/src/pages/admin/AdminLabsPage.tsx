import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApi } from '../../lib/useApi'
import { StatusPill } from './ui'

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

export function AdminLabsPage() {
  const { t } = useTranslation()
  const { data } = useApi<{ data: Row[] }>('/admin/labs')
  return (
    <div>
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-ink-100">{t('admin.nav.labs')}</h2>
        <Link to="/admin/laboratoriyalar/yangi" className="rounded-full bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-400">
          + {t('admin.new')}
        </Link>
      </div>
      <div className="mt-5 overflow-x-auto rounded-2xl border border-ink-100/10">
        <table className="w-full text-left text-sm">
          <thead className="bg-ink-900 text-xs text-ink-500 uppercase">
            <tr>
              <th className="px-4 py-3">{t('admin.fields.titleUz')}</th>
              <th className="px-4 py-3">{t('admin.fields.course')}</th>
              <th className="px-4 py-3">{t('lab.tabs.video')} · {t('lab.tabs.slides')} · {t('lab.tabs.test')}</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100/5">
            {data?.data.map((r) => (
              <tr key={r.id} className="hover:bg-ink-100/[0.03]">
                <td className="px-4 py-3 font-semibold text-ink-100">{r.title_uz}</td>
                <td className="px-4 py-3 text-ink-300">{r.course_title ?? '—'}</td>
                <td className="px-4 py-3 text-ink-300">
                  {r.youtube_id ? '✓' : '—'} · {r.presentation_url ? '✓' : '—'} · {r.question_count}
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <StatusPill on={!!r.is_published} onLabel={t('admin.published')} offLabel={t('admin.draft')} />
                  <Link to={`/admin/laboratoriyalar/${r.id}`} className="ml-3 font-semibold text-brand-600 hover:underline">
                    {t('admin.edit')}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
