import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

export function NotFoundPage() {
  const { t } = useTranslation()
  return (
    <section className="mx-auto max-w-7xl px-5 py-32 text-center">
      <p className="text-7xl font-extrabold text-brand-500">404</p>
      <h1 className="mt-4 text-2xl font-bold text-ink-100">{t('notFound.title')}</h1>
      <Link to="/" className="mt-8 inline-block rounded-full bg-brand-500 px-5 py-2.5 text-sm font-bold text-white">
        {t('notFound.back')}
      </Link>
    </section>
  )
}
