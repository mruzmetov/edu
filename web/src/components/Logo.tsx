import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

/** Brend lockup: «IX uchquni» belgisi + «Ixtidor» (Space Grotesk) + «AKADEMIYASI» (DM Sans) */
export function Logo() {
  const { t } = useTranslation()
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label={t('brand.name')}>
      <img src={`${import.meta.env.BASE_URL}brand/ixtidor-mark.svg`} alt="" width={36} height={36} className="size-9" />
      <span className="leading-none">
        <span className="font-brand block text-xl font-bold tracking-tight text-ink-100">{t('brand.short')}</span>
        <span className="font-brand-sub mt-1 block text-[9.5px] font-medium tracking-[0.22em] text-ink-300 uppercase">
          {t('brand.suffix')}
        </span>
      </span>
    </Link>
  )
}
