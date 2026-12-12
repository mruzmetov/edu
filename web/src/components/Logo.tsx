import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

export function Logo() {
  const { t } = useTranslation()
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label={t('brand.name')}>
      <span className="grid size-9 place-items-center rounded-lg bg-brand-500 text-lg font-extrabold text-white">E</span>
      <span className="leading-tight">
        <span className="block text-lg font-bold text-white">{t('brand.name')}</span>
        <span className="block text-[10px] uppercase tracking-wider text-ink-500">{t('brand.tagline')}</span>
      </span>
    </Link>
  )
}
