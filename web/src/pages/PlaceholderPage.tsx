import { useTranslation } from 'react-i18next'

export function PlaceholderPage({ titleKey }: { titleKey: string }) {
  const { t } = useTranslation()
  return (
    <section className="mx-auto max-w-7xl px-5 py-24">
      <h1 className="text-4xl font-extrabold text-ink-100">{t(titleKey)}</h1>
      <p className="mt-4 text-ink-300">{t('soon')}</p>
    </section>
  )
}
