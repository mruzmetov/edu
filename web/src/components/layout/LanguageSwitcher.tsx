import { useTranslation } from 'react-i18next'
import { SUPPORTED_LOCALES, setLocale, type Locale } from '../../i18n'

export function LanguageSwitcher() {
  const { t, i18n } = useTranslation()
  return (
    <label className="relative flex items-center text-xs font-semibold text-ink-300 hover:text-ink-100">
      <span className="sr-only">{t('lang.label')}</span>
      <span aria-hidden="true" className="pr-4 uppercase">{i18n.language}</span>
      <select
        value={i18n.language}
        onChange={(e) => void setLocale(e.target.value as Locale)}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        {SUPPORTED_LOCALES.map((l) => (
          <option key={l} value={l} className="bg-ink-900 normal-case">
            {l.toUpperCase()} · {t(`lang.${l}`)}
          </option>
        ))}
      </select>
      <span className="pointer-events-none absolute top-1/2 right-0 -translate-y-1/2 text-[9px]">▾</span>
    </label>
  )
}
