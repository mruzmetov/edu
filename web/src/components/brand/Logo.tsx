import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

/**
 * Brend lockup: qalpoqli «Z», ochiq kitob va yulduzli belgi + «Zinnuraxon» (Space Grotesk) + «EDUCATION» (DM Sans).
 * Belgi ikki xil: yorug' fonda to'q binafsha, qorong'i fonda och binafsha. Manba: public/brand/
 */
export function Logo() {
  const { t } = useTranslation()
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2 whitespace-nowrap" aria-label={t('brand.name')}>
      <img src="/brand/zinnuraxon-emblem.svg" alt="" width={44} height={44} className="size-11 shrink-0 dark:hidden" />
      <img src="/brand/zinnuraxon-emblem-dark.svg" alt="" width={44} height={44} className="hidden size-11 shrink-0 dark:block" />
      <span className="leading-none">
        <span className="font-brand block text-xl font-bold tracking-tight text-ink-100">{t('brand.short')}</span>
        <span className="font-brand-sub mt-1 block text-[9.5px] font-medium tracking-[0.22em] text-ink-300 uppercase">
          {t('brand.suffix')}
        </span>
      </span>
    </Link>
  )
}
