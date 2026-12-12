import { useTranslation } from 'react-i18next'
import { useAuth } from '../lib/auth'

export function DashboardPage() {
  const { t } = useTranslation()
  const { user } = useAuth()
  if (!user) return null
  return (
    <section className="mx-auto max-w-7xl px-5 py-16">
      <span className="rounded-full bg-brand-500/15 px-3 py-1 text-xs font-bold tracking-wide text-brand-300 uppercase">
        {t(`user.roles.${user.role}`)}
      </span>
      <h1 className="mt-4 text-4xl font-extrabold text-white">{t('dashboard.greeting', { name: user.firstName })}</h1>
      <p className="mt-3 text-ink-300">{t('dashboard.soon')}</p>
    </section>
  )
}
