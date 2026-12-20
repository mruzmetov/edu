import { useTranslation } from 'react-i18next'

/** Klaviatura foydalanuvchisi uchun "asosiy kontentga o'tish" havolasi (Tab bosilganda ko'rinadi) */
export function SkipLink() {
  const { t } = useTranslation()
  return (
    <a
      href="#main"
      className="skip-link"
      onClick={(e) => {
        e.preventDefault()
        document.getElementById('main')?.focus()
      }}
    >
      {t('layout.skip')}
    </a>
  )
}
