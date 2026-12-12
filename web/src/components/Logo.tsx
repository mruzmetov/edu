// Vaqtinchalik matnli logo: Figma dagi rasmiy logo tayyor bo'lgach SVG bilan almashtiriladi
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

export function Logo() {
  const { t } = useTranslation()
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label={t('brand.name')}>
      <span className="grid size-9 place-items-center rounded-lg bg-brand-500 text-lg font-extrabold text-white">{t('brand.mark')}</span>
      <span className="leading-tight">
        <span className="block text-lg font-extrabold tracking-tight text-white">{t('brand.short')}</span>
        <span className="block text-[10px] font-semibold uppercase tracking-[0.22em] text-brand-300">{t('brand.suffix')}</span>
      </span>
    </Link>
  )
}
