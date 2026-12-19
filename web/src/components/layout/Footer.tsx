import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Logo } from '../brand/Logo'
import { SocialLinks, TelegramIcon } from '../brand/TelegramIcon'
import { ButtonAnchor, Container } from '../ui'
import { DEVELOPER_NAME, FOOTER_COLUMNS, TELEGRAM_CHANNEL_URL } from '../../config/site'

/**
 * Sayt footeri (standart tartib): brend va qisqa tavsif + ijtimoiy tarmoqlar, havola ustunlari,
 * bog'lanish ustuni (Telegram kanal), pastda mualliflik huquqi qatori.
 */
export function Footer() {
  const { t } = useTranslation()
  const year = new Date().getFullYear()

  return (
    <footer className="mt-16 border-t border-ink-100/8 bg-ink-900">
      <Container className="grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.3fr]">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-4 text-sm leading-relaxed text-ink-500">{t('footer.about')}</p>
          <div className="mt-5">
            <SocialLinks label={t('footer.social')} t={t} />
          </div>
        </div>

        {FOOTER_COLUMNS.map((col) => (
          <nav key={col.titleKey} aria-label={t(col.titleKey)}>
            <h2 className="text-xs font-bold tracking-[0.16em] text-ink-100 uppercase">{t(col.titleKey)}</h2>
            <ul className="mt-4 space-y-2.5">
              {col.links.map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className="text-sm text-ink-500 transition hover:text-brand-700">
                    {t(l.key)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}

        <div>
          <h2 className="text-xs font-bold tracking-[0.16em] text-ink-100 uppercase">{t('footer.contact')}</h2>
          <div className="mt-4 rounded-3xl bg-brand-gradient p-5 text-white">
            <p className="flex items-center gap-2 font-bold">
              <TelegramIcon className="size-5" />
              {t('footer.telegramTitle')}
            </p>
            <p className="mt-2 text-sm text-white/80">{t('footer.telegramText')}</p>
            <ButtonAnchor href={TELEGRAM_CHANNEL_URL} variant="light" size="sm" className="mt-4">
              {t('footer.subscribe')}
            </ButtonAnchor>
          </div>
          <p className="mt-3 text-xs text-ink-500">{t('footer.writeUs')}</p>
        </div>
      </Container>

      <div className="border-t border-ink-100/8">
        <Container className="flex flex-col gap-2 py-5 text-xs text-ink-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} {t('brand.name')}. {t('footer.rights')}</p>
          <p>
            {t('footer.qrNote')}
            <span className="mx-2" aria-hidden="true">·</span>
            {/* Platforma Zinnuraxon Education'niki; Try Merge uni ishlab chiqqan firma */}
            {t('footer.developedBy', { company: DEVELOPER_NAME })}
          </p>
        </Container>
      </div>
    </footer>
  )
}
