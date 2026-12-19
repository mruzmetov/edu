import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

/** Brend lockup: «Z» monogramma belgisi + «Zinnuraxon» (Space Grotesk) + «EDUCATION» (DM Sans). Manba: public/brand/ */
export function Logo() {
  const { t } = useTranslation()
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2.5 whitespace-nowrap" aria-label={t('brand.name')}>
      <img src="/brand/zinnuraxon-mark.svg" alt="" width={40} height={40} className="size-10 shrink-0" />
      <span className="leading-none">
        <span className="font-brand block text-xl font-bold tracking-tight text-ink-100">{t('brand.short')}</span>
        <span className="font-brand-sub mt-1 block text-[9.5px] font-medium tracking-[0.22em] text-ink-300 uppercase">
          {t('brand.suffix')}
        </span>
      </span>
    </Link>
  )
}
