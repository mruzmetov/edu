import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Icon } from '../icons/Icon'
import { Card, CardHeader } from '../ui'
import { longDate } from '../../lib/dates'
import { useApi } from '../../lib/useApi'

interface Item {
  code: string
  courseTitle: string
  issuedAt: string
  revoked: boolean
}

/** Shaxsiy kabinetdagi "Sertifikatlarim" ro'yxati */
export function MyCertificates() {
  const { t, i18n } = useTranslation()
  const { data } = useApi<{ data: Item[] }>(`/certificates/mine?lang=${i18n.language}`)
  const items = data?.data ?? []
  return (
    <Card>
      <CardHeader title={t('cert.mine.title')} subtitle={t('cert.mine.hint')} />
      {items.length === 0 ? (
        <p className="rounded-2xl bg-ink-800 px-4 py-5 text-center text-sm text-ink-500">{t('cert.mine.empty')}</p>
      ) : (
        <ul className="space-y-2.5">
          {items.map((c) => (
            <li key={c.code}>
              <Link to={`/sertifikat/${c.code}`} className="flex items-center gap-3 rounded-2xl bg-ink-800 p-3 transition hover:bg-brand-50">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sand-300/60 text-sand-700">
                  <Icon name="award" className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-ink-100">{c.courseTitle}</span>
                  <span className="mt-0.5 block text-xs text-ink-500">
                    {longDate(c.issuedAt, i18n.language)}
                    {c.revoked && <span className="ml-2 font-semibold text-red-700">· {t('cert.mine.revoked')}</span>}
                  </span>
                </span>
                <Icon name="chevronRight" className="size-4 shrink-0 text-ink-500" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
