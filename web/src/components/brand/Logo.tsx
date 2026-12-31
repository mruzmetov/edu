import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

/**
 * Brend lockup: teal doira ichida burgut boshi va ochiq kitob + «Zinnuraxon» (Noto Serif, to'q slate) + «EDUCATION» (Roboto).
 * Belgi yorug' va qorong'i fonda bir xil. To'liq burgut (zinnuraxon-burgut.svg) faqat katta joylarda: sertifikat, ulashish rasmi. Manba: public/brand/
 */
export function Logo() {
  const { t } = useTranslation()
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2 whitespace-nowrap" aria-label={t('brand.name')}>
      <img src="/brand/zinnuraxon-emblem.svg" alt="" width={40} height={40} className="size-10 shrink-0" />
      <span className="leading-none">
        <span className="font-brand block text-heading text-lg font-bold tracking-tight">{t('brand.short')}</span>
        <span className="font-brand-sub mt-1 block text-[9.5px] font-medium tracking-[0.22em] text-teal-700 uppercase">
          {t('brand.suffix')}
        </span>
      </span>
    </Link>
  )
}
