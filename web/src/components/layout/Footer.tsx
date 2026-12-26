import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Logo } from '../brand/Logo'
import { SocialLinks, TelegramIcon } from '../brand/TelegramIcon'
import { ButtonAnchor, Container } from '../ui'
import { DEVELOPER, FOOTER_COLUMNS, TELEGRAM_CHANNEL_URL } from '../../config/site'
import { SUPPORT_BOT, SUPPORT_BOT_URL, SUPPORT_PHONE, SUPPORT_PHONE_DISPLAY } from '../../../../shared/contact'
import { openChat } from '../../lib/chatBus'

/**
 * Sayt footeri (standart tartib): brend va qisqa tavsif + ijtimoiy tarmoqlar, havola ustunlari,
 * bog'lanish ustuni (Telegram kanal), pastda mualliflik huquqi qatori.
 */
export function Footer() {
  const { t } = useTranslation()
  const year = new Date().getFullYear()

  return (
    <footer className="mt-16 print:hidden border-t border-ink-100/8 bg-ink-900">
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
          <p className="mt-4 text-xs text-ink-500">{t('footer.writeUs')}</p>
          <ul className="mt-2 space-y-1.5 text-sm">
            <li>
              <a href={`tel:${SUPPORT_PHONE}`} className="font-semibold text-ink-100 transition hover:text-brand-700">
                {SUPPORT_PHONE_DISPLAY}
              </a>
            </li>
            <li>
              <button type="button" onClick={() => openChat()} className="text-ink-500 transition hover:text-brand-700">
                {t('footer.chat')}
              </button>
            </li>
            <li>
              <a href={SUPPORT_BOT_URL} target="_blank" rel="noopener" className="text-ink-500 transition hover:text-brand-700">
                {t('footer.bot')}: @{SUPPORT_BOT}
              </a>
            </li>
          </ul>
        </div>
      </Container>

      <div className="border-t border-ink-100/8">
        <Container className="flex flex-col gap-4 py-5 text-xs text-ink-500 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p>© {year} {t('brand.name')}. {t('footer.rights')}</p>
            <p>{t('footer.qrNote')}</p>
            <p className="flex flex-wrap gap-x-4 gap-y-1">
              <Link to="/shartlar" className="transition hover:text-brand-700">
                {t('legal.terms')}
              </Link>
              <Link to="/maxfiylik" className="transition hover:text-brand-700">
                {t('legal.privacy')}
              </Link>
            </p>
          </div>
          <DeveloperCredit label={t('footer.developedBy')} />
        </Container>
      </div>
    </footer>
  )
}

/** Ishlab chiquvchi firma: platforma Zinnuraxon Education'niki, Try Merge uni ishlab chiqqan */
function DeveloperCredit({ label }: { label: string }) {
  const lockup = (
    <>
      <img src={DEVELOPER.mark} alt="" width={33} height={28} className="h-7 w-[33px] shrink-0" />
      <span className="leading-none">
        <span className="font-brand block text-sm font-bold tracking-tight text-ink-100">{DEVELOPER.name}</span>
        <span className="font-brand-sub mt-0.5 block text-[8px] font-medium tracking-[0.22em] text-ink-300 uppercase">{DEVELOPER.suffix}</span>
      </span>
    </>
  )
  return (
    <div className="flex items-center gap-3">
      <span className="text-[10px] font-semibold tracking-[0.16em] text-ink-500 uppercase">{label}</span>
      {DEVELOPER.url ? (
        <a href={DEVELOPER.url} target="_blank" rel="noopener" className="flex items-center gap-2 rounded-lg transition hover:opacity-80">
          {lockup}
        </a>
      ) : (
        <span className="flex items-center gap-2">{lockup}</span>
      )}
    </div>
  )
}
