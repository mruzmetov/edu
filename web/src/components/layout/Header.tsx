import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Logo } from '../brand/Logo'
import { LanguageSwitcher } from './LanguageSwitcher'
import { ArrowIcon } from '../icons/ArrowIcon'
import { TelegramChannelLink } from '../brand/TelegramIcon'
import { useAuth } from '../../lib/auth'

const NAV = [
  { to: '/yonalishlar', key: 'nav.directions' },
  { to: '/kurslar', key: 'nav.courses' },
  { to: '/attestatsiya', key: 'nav.attestation' },
  { to: '/qanday-ishlaydi', key: 'nav.howItWorks' },
  { to: '/oqituvchilar', key: 'nav.forTeachers' },
  { to: '/yordam', key: 'nav.help' },
] as const

export function Header() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const { user, logout } = useAuth()

  return (
    <header className="sticky top-0 z-30 border-b border-ink-100/5 bg-ink-950/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-8 px-5">
        <Logo />
        <nav className="hidden flex-1 items-center gap-6 lg:flex" aria-label="Asosiy">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `text-sm font-medium transition-colors ${isActive ? 'text-ink-100' : 'text-ink-300 hover:text-ink-100'}`
              }
            >
              {t(item.key)}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-4">
          <TelegramChannelLink label={t('nav.telegram')} />
          <LanguageSwitcher />
          {user ? (
            <>
              <Link
                to="/panel"
                className="hidden items-center gap-2 rounded-full border border-ink-100/15 py-1 pr-4 pl-1 text-sm font-semibold text-ink-100 hover:border-brand-400 sm:flex"
              >
                <span className="grid size-7 place-items-center rounded-full bg-brand-500 text-xs font-bold">
                  {user.firstName.slice(0, 1).toUpperCase()}
                </span>
                {user.firstName}
              </Link>
              <Link to="/kalendar" className="hidden text-sm font-semibold text-ink-100 hover:text-ink-100 md:block">
                {t('nav.calendar')}
              </Link>
              {user.role === 'admin' && (
                <Link to="/admin" className="hidden text-sm font-semibold text-brand-600 hover:text-ink-100 sm:block">
                  {t('nav.admin')}
                </Link>
              )}
              <button type="button" onClick={logout} className="hidden text-sm text-ink-300 hover:text-ink-100 sm:block">
                {t('user.logout')}
              </button>
            </>
          ) : (
            <>
              <Link to="/kirish" className="hidden text-sm font-semibold text-ink-100 hover:text-ink-100 sm:block">
                {t('nav.login')}
              </Link>
              <Link
                to="/kirish"
                className="hidden items-center gap-2 rounded-full border border-ink-100/25 py-1.5 pr-1.5 pl-4 text-xs font-bold tracking-wide text-ink-100 uppercase transition hover:border-brand-400 sm:flex"
              >
                {t('nav.register')}
                <span className="grid size-6 place-items-center rounded-full bg-brand-500 text-white">
                  <ArrowIcon className="size-3" />
                </span>
              </Link>
            </>
          )}
          <button
            type="button"
            className="rounded-md p-2 text-ink-100 lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            onClick={() => setOpen((v) => !v)}
          >
            <span className="sr-only">{t('nav.menu')}</span>
            <svg viewBox="0 0 20 20" className="size-5" aria-hidden="true">
              <path d="M3 6h14M3 10h14M3 14h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-nav" className="border-t border-ink-100/5 px-5 pb-4 lg:hidden" aria-label="Mobil">
          {NAV.map((item) => (
            <Link key={item.to} to={item.to} onClick={() => setOpen(false)} className="block py-2.5 text-sm text-ink-100">
              {t(item.key)}
            </Link>
          ))}
          {user && (
            <Link to="/kalendar" onClick={() => setOpen(false)} className="block py-2.5 text-sm text-ink-100">
              {t('nav.calendar')}
            </Link>
          )}
          {user ? (
            <Link to="/panel" onClick={() => setOpen(false)} className="mt-2 block py-2.5 text-sm font-semibold text-brand-600">
              {t('user.dashboard')}
            </Link>
          ) : (
            <Link to="/kirish" onClick={() => setOpen(false)} className="mt-2 block py-2.5 text-sm font-semibold text-brand-600">
              {t('nav.login')} / {t('nav.register')}
            </Link>
          )}
        </nav>
      )}
    </header>
  )
}
