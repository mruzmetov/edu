import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Logo } from '../brand/Logo'
import { LanguageSwitcher } from './LanguageSwitcher'
import { Icon } from '../icons/Icon'
import { ButtonLink, cx } from '../ui'
import { MAIN_NAV } from '../../config/site'
import { useAuth } from '../../lib/auth'
import { useDismiss } from './useDismiss'
import { useDirectionLinks } from '../../lib/directions'

const navCls = ({ isActive }: { isActive: boolean }) =>
  cx(
    'rounded-full px-3 py-2 text-sm font-semibold transition-colors',
    isActive ? 'bg-brand-50 text-brand-700' : 'text-ink-300 hover:bg-ink-800 hover:text-ink-100',
  )

/** "Yo'nalishlar" ochiladigan menyusi: kategoriyalar va barcha yo'nalishlar sahifasi */
function DirectionsMenu() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(wrap, open, close, btn)
  const { pathname, search } = useLocation()
  useEffect(close, [pathname, search, close])
  const items = useDirectionLinks()
  const active = pathname.startsWith('/yonalishlar')

  return (
    <div ref={wrap} className="relative">
      <button
        ref={btn}
        type="button"
        aria-expanded={open}
        aria-controls="directions-menu"
        onClick={() => setOpen((v) => !v)}
        className={cx(navCls({ isActive: active || open }), 'flex items-center gap-1')}
      >
        {t('nav.directions')}
        <Icon name="chevronDown" className={cx('size-4 transition', open && 'rotate-180')} />
      </button>
      {open && (
        <div id="directions-menu" className="animate-pop absolute top-full left-0 mt-2 w-[min(560px,90vw)] rounded-3xl border border-ink-100/8 bg-ink-900 p-3 shadow-pop">
          <p className="px-3 pt-1 pb-2 text-[11px] font-bold tracking-[0.16em] text-ink-500 uppercase">{t('nav.directionsHint')}</p>
          <ul className="grid grid-cols-2 gap-1">
            {items.map((d) => (
              <li key={d.key}>
                <Link to={d.href} className="flex items-center gap-2.5 rounded-2xl px-3 py-2.5 text-sm font-semibold text-ink-300 hover:bg-brand-50 hover:text-brand-700">
                  <span className="size-1.5 rounded-full bg-brand-400" aria-hidden="true" />
                  {d.label}
                </Link>
              </li>
            ))}
          </ul>
          <Link to="/yonalishlar" className="mt-2 flex items-center justify-between rounded-2xl bg-brand-50 px-4 py-3 text-sm font-bold text-brand-700 hover:bg-brand-100">
            {t('nav.allDirections')}
            <Icon name="arrowRight" className="size-4" />
          </Link>
        </div>
      )}
    </div>
  )
}

/** Kirgan foydalanuvchi menyusi: kabinet, kalendar, admin panel, chiqish */
function UserMenu() {
  const { t } = useTranslation()
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(wrap, open, close, btn)
  const { pathname } = useLocation()
  useEffect(close, [pathname, close])
  if (!user) return null

  const item = 'flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold text-ink-300 hover:bg-brand-50 hover:text-brand-700'
  return (
    <div ref={wrap} className="relative">
      <button
        ref={btn}
        type="button"
        aria-expanded={open}
        aria-controls="user-menu"
        aria-label={t('layout.userMenu')}
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-full border border-ink-100/10 bg-ink-900 py-1 pr-3 pl-1 text-sm font-semibold text-ink-100 transition hover:border-brand-300"
      >
        <span className="grid size-8 place-items-center rounded-full bg-brand-500 text-xs font-bold text-white">{user.firstName.slice(0, 1).toUpperCase()}</span>
        <span className="hidden max-w-28 truncate sm:block">{user.firstName}</span>
        <Icon name="chevronDown" className="size-4 text-ink-500" />
      </button>
      {open && (
        <div id="user-menu" className="animate-pop absolute top-full right-0 mt-2 w-64 rounded-3xl border border-ink-100/8 bg-ink-900 p-2 shadow-pop">
          <div className="px-3 pt-2 pb-3">
            <p className="truncate font-bold text-ink-100">{user.firstName}</p>
            <p className="text-xs text-ink-500">{t(`user.roles.${user.role}`)}</p>
          </div>
          <Link to="/panel" className={item}><Icon name="home" />{t('user.dashboard')}</Link>
          <Link to="/kalendar" className={item}><Icon name="calendar" />{t('nav.calendar')}</Link>
          {user.role === 'admin' && <Link to="/admin" className={item}><Icon name="shield" />{t('layout.adminPanel')}</Link>}
          <div className="my-1 border-t border-ink-100/8" />
          <button type="button" onClick={logout} className={cx(item, 'w-full hover:bg-rose-300/25 hover:text-ink-100')}>
            <Icon name="logout" />
            {t('user.logout')}
          </button>
        </div>
      )}
    </div>
  )
}

/** Mobil menyu (lg dan kichik): o'ngdan chiqadigan panel */
function MobileNav({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const { user, logout } = useAuth()
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // Menyu yopilganda fokus uni ochgan tugmaga qaytadi
    const opener = document.activeElement as HTMLElement | null
    panel.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return onClose()
      // Fokus menyu ichida aylanadi (aria-modal)
      if (e.key !== 'Tab' || !panel.current) return
      const els = Array.from(panel.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), summary, select, input'))
      if (els.length === 0) return
      const first = els[0]
      const last = els[els.length - 1]
      const active = document.activeElement
      if (e.shiftKey && (active === first || active === panel.current)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (active === last || !panel.current.contains(active))) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
      if (opener && document.contains(opener)) opener.focus()
    }
  }, [onClose])
  const items = useDirectionLinks()
  const row = 'flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-semibold text-ink-100 hover:bg-brand-50'

  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={t('nav.menu')}>
      <button type="button" tabIndex={-1} className="absolute inset-0 bg-ink-100/30 backdrop-blur-sm" aria-label={t('layout.closeMenu')} onClick={onClose} />
      <div ref={panel} tabIndex={-1} className="absolute inset-y-0 right-0 flex w-80 max-w-[88vw] flex-col overflow-y-auto bg-ink-900 p-4 shadow-2xl outline-none">
        <div className="mb-3 flex items-center justify-between">
          <Logo />
          <button type="button" onClick={onClose} className="grid size-10 place-items-center rounded-full text-ink-300 hover:bg-ink-800" aria-label={t('layout.closeMenu')}>
            <Icon name="close" />
          </button>
        </div>
        <nav aria-label={t('nav.menu')} className="space-y-1">
          <details className="group rounded-2xl">
            <summary className={cx(row, 'cursor-pointer list-none justify-between')}>
              <span className="flex items-center gap-3"><Icon name="grid" />{t('nav.directions')}</span>
              <Icon name="chevronDown" className="size-4 transition group-open:rotate-180" />
            </summary>
            <ul className="mt-1 mb-2 grid grid-cols-2 gap-1 pl-3">
              {items.map((d) => (
                <li key={d.key}>
                  <Link to={d.href} onClick={onClose} className="block rounded-xl px-3 py-2 text-sm text-ink-300 hover:bg-brand-50 hover:text-brand-700">{d.label}</Link>
                </li>
              ))}
              <li className="col-span-2">
                <Link to="/yonalishlar" onClick={onClose} className="block rounded-xl px-3 py-2 text-sm font-bold text-brand-700 hover:bg-brand-50">{t('nav.allDirections')} →</Link>
              </li>
            </ul>
          </details>
          {MAIN_NAV.map((it) => (
            <Link key={it.to} to={it.to} onClick={onClose} className={row}>
              {it.icon && <Icon name={it.icon} />}
              {t(it.key)}
            </Link>
          ))}
        </nav>
        <div className="mt-auto space-y-2 border-t border-ink-100/8 pt-4">
          <div className="flex items-center justify-between px-3 text-sm text-ink-500">
            {t('lang.label')}
            <LanguageSwitcher />
          </div>
          {user ? (
            <>
              <Link to="/panel" onClick={onClose} className={row}><Icon name="home" />{t('user.dashboard')}</Link>
              <Link to="/kalendar" onClick={onClose} className={row}><Icon name="calendar" />{t('nav.calendar')}</Link>
              {user.role === 'admin' && <Link to="/admin" onClick={onClose} className={row}><Icon name="shield" />{t('layout.adminPanel')}</Link>}
              <button type="button" onClick={() => { onClose(); void logout() }} className={cx(row, 'w-full text-ink-300')}>
                <Icon name="logout" />
                {t('user.logout')}
              </button>
            </>
          ) : (
            <div className="grid gap-2">
              <ButtonLink to="/kirish" onClick={onClose} variant="primary" block>{t('nav.register')}</ButtonLink>
              <ButtonLink to="/kirish" onClick={onClose} variant="outline" block>{t('nav.login')}</ButtonLink>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export function Header() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const { pathname } = useLocation()
  useEffect(close, [pathname, close])

  return (
    <header className="sticky top-0 z-40 border-b border-ink-100/6 bg-ink-950/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-6 px-5 lg:px-8">
        <Logo />
        <nav className="hidden flex-1 items-center gap-0.5 lg:flex" aria-label={t('nav.menu')}>
          <DirectionsMenu />
          {MAIN_NAV.map((it) => (
            <NavLink key={it.to} to={it.to} className={navCls}>
              {t(it.key)}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <span className="hidden sm:block"><LanguageSwitcher /></span>
          {user ? (
            <UserMenu />
          ) : (
            <>
              <Link to="/kirish" className="hidden rounded-full px-3 py-2 text-sm font-semibold text-ink-100 hover:bg-ink-800 sm:block">
                {t('nav.login')}
              </Link>
              <span className="hidden sm:block">
                <ButtonLink to="/kirish" size="md">
                  {t('nav.register')}
                  <Icon name="arrowRight" className="size-4" />
                </ButtonLink>
              </span>
            </>
          )}
          <button
            type="button"
            className="grid size-10 place-items-center rounded-full text-ink-100 hover:bg-ink-800 lg:hidden"
            aria-expanded={open}
            aria-label={t('layout.openMenu')}
            onClick={() => setOpen(true)}
          >
            <Icon name="menu" />
          </button>
        </div>
      </div>
      {open && <MobileNav onClose={close} />}
    </header>
  )
}
