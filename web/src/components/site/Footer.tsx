import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Logo } from '../Logo'
import { fieldHref, useFields } from '../../lib/fields'
import { FaTelegramPlane } from 'react-icons/fa'
import { LuCircleHelp, LuClock } from 'react-icons/lu'

const BOT = 'ixtidor_bot'

export function Footer() {
  const { t } = useTranslation()
  const fields = useFields()
  const col = 'text-sm font-bold text-ink-100'
  const a = 'text-sm text-ink-300 transition hover:text-brand-600'
  return (
    <footer className="mt-24 border-t border-ink-100/10 bg-lavender-100">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-ink-300">{t('footer.about')}</p>
          <a
            href={`https://t.me/${BOT}`}
            target="_blank"
            rel="noreferrer"
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600"
          >
            <FaTelegramPlane className="size-4" aria-hidden="true" /> @{BOT}
          </a>
        </div>
        <div>
          <p className={col}>{t('footer.platform')}</p>
          <ul className="mt-4 space-y-2.5">
            <li><Link to="/kurslar" className={a}>{t('nav.courses')}</Link></li>
            <li><Link to="/blog" className={a}>{t('nav.blog')}</Link></li>
            <li><Link to="/boglanish" className={a}>{t('nav.contact')}</Link></li>
            <li><Link to="/kirish" className={a}>{t('nav.login')}</Link></li>
          </ul>
        </div>
        <div>
          <p className={col}>{t('nav.fields')}</p>
          <ul className="mt-4 space-y-2.5">
            {(fields ?? []).map((f) => (
              <li key={f.slug}>
                <Link to={fieldHref(f.slug)} className={a}>
                  {f.name}
                </Link>
              </li>
            ))}
            <li>
              <Link to="/attestatsiya" className={a}>
                {t('nav.attestation')}
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className={col}>{t('footer.help')}</p>
          <ul className="mt-4 space-y-2.5 text-sm text-ink-300">
            <li>
              <Link to="/#faq" className={`inline-flex items-center gap-2 ${a}`}>
                <LuCircleHelp className="size-4" aria-hidden="true" /> {t('home.faqTitle')}
              </Link>
            </li>
            <li className="inline-flex items-center gap-2">
              <LuClock className="size-4" aria-hidden="true" /> {t('contact.hours')}: {t('contact.hoursValue')}
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-ink-100/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-5 text-xs text-ink-500 sm:flex-row sm:justify-between">
          <span>© {new Date().getFullYear()} {t('brand.name')}. {t('footer.rights')}</span>
          <span>{t('footer.credit')}</span>
        </div>
      </div>
    </footer>
  )
}
