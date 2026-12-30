import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Logo } from '../brand/Logo'
import { LanguageSwitcher } from './LanguageSwitcher'
import { ThemeToggle } from './ThemeToggle'
import { NotificationBell } from './NotificationBell'
import { Icon } from '../icons/Icon'
import { Avatar, ButtonLink, cx } from '../ui'
import { TEACH_LINK } from '../../config/site'
import { useAuth } from '../../lib/auth'
import { useDismiss } from './useDismiss'
import { useCatalog, type Catalog } from '../../lib/catalog'

const navCls = ({ isActive }: { isActive: boolean }) =>
  cx(
    'rounded-full px-3 py-2 text-sm font-semibold transition-colors',
    isActive ? 'bg-brand-50 text-brand-500 dark:text-brand-700' : 'text-ink-300 hover:bg-emerald-50 hover:text-ink-100',
  )

/** Joriy sahifa "Abituriyentlar" bo'limimi (/kurslar?yonalish=...) */
function useActiveGoal(cat: Catalog): string | undefined {
  const { pathname, search } = useLocation()
  if (pathname !== '/kurslar') return undefined
  const f = cat.resolve(new URLSearchParams(search).get('yonalish') ?? '')
  return f.group?.goal ? f.group.id : undefined
}

/**
 * "Kurslar" mega-menyusi (WAI-ARIA disclosure): chapda bo'limlar, o'rtada tanlangan bo'limning yo'nalishlari,
 * o'ngda maqsad bo'yicha bo'limlar (Attestatsiya, Abituriyentlar). Katalog: config/catalog.ts
 */
function CoursesMenu() {
  const { t } = useTranslation()
  const cat = useCatalog()
  const [open, setOpen] = useState(false)
  const [activeId, setActiveId] = useState(cat.subjects[0]?.id)
  const wrap = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(wrap, open, close, btn)
  const { pathname, search } = useLocation()
  useEffect(close, [pathname, search, close])
  const goal = useActiveGoal(cat)
  const current = (pathname.startsWith('/kurslar') && !goal) || pathname.startsWith('/yonalishlar') || pathname.startsWith('/lab/')
  const active = cat.subjects.find((g) => g.id === activeId) ?? cat.subjects[0]

  return (
    <div ref={wrap} className="relative">
      <button
        ref={btn}
        type="button"
        aria-expanded={open}
        aria-controls="courses-menu"
        onClick={() => setOpen((v) => !v)}
        className={cx(navCls({ isActive: current || open }), 'flex items-center gap-1')}
      >
        {t('nav.courses')}
        <Icon name="chevronDown" className={cx('size-4 transition', open && 'rotate-180')} />
      </button>
      {open && active && (
        <div id="courses-menu" className="animate-pop absolute top-full left-0 mt-2 w-[min(900px,92vw)] overflow-hidden rounded-3xl border border-ink-700 bg-ink-900 shadow-pop">
          <div className="grid grid-cols-[250px_minmax(0,1fr)_230px]">
            <div className="border-r border-ink-700 p-3">
              <p className="px-3 pt-1 pb-2 text-[11px] font-bold tracking-[0.16em] text-ink-500 uppercase">{t('nav.groupsTitle')}</p>
              <ul className="space-y-0.5">
                {cat.subjects.map((g) => (
                  <li key={g.id}>
                    <Link
                      to={g.href}
                      onMouseEnter={() => setActiveId(g.id)}
                      onFocus={() => setActiveId(g.id)}
                      className={cx(
                        'flex items-center gap-2.5 rounded-2xl px-3 py-2.5 text-sm font-semibold transition-colors',
                        g.id === active.id ? 'bg-brand-50 text-brand-700' : 'text-ink-300 hover:text-ink-100',
                      )}
                    >
                      <Icon name={g.icon} className="size-4.5 shrink-0" />
                      <span className="flex-1">{g.label}</span>
                      <Icon name="chevronRight" className={cx('size-4', g.id === active.id ? 'opacity-100' : 'opacity-0')} />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div className="p-5">
              <p className="text-base font-extrabold text-ink-100">{active.label}</p>
              <p className="mt-1 text-sm text-ink-500">{active.text}</p>
              <ul className="mt-4 grid grid-cols-2 gap-1">
                {active.directions.map((d) => (
                  <li key={d.id}>
                    <Link to={d.href} className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-ink-300 hover:bg-emerald-50 hover:text-brand-700">
                      <span className="size-1.5 rounded-full bg-brand-400" aria-hidden="true" />
                      {d.label}
                    </Link>
                  </li>
                ))}
              </ul>
              <Link to={active.href} className="mt-4 inline-flex items-center gap-1.5 px-3 text-sm font-bold text-brand-700 hover:underline">
                {t('nav.allInGroup', { name: active.label })}
                <Icon name="arrowRight" className="size-4" />
              </Link>
            </div>
            <div className="border-l border-ink-700 bg-ink-950/60 p-3">
              <p className="px-2 pt-1 pb-2 text-[11px] font-bold tracking-[0.16em] text-ink-500 uppercase">{t('nav.goalsTitle')}</p>
              <ul className="space-y-2">
                {cat.goals.map((g, i) => (
                  <li key={g.id}>
                    <Link
                      to={g.href}
                      className={cx(
                        'block rounded-2xl p-3 transition',
                        i === 0 ? 'bg-brand-gradient text-white hover:brightness-110' : 'border border-ink-700 bg-ink-900 hover:border-brand-300',
                      )}
                    >
                      <span className="flex items-center gap-2 text-sm font-bold">
                        <Icon name={g.icon} className="size-4.5" />
                        {g.label}
                      </span>
                      <span className={cx('mt-1 block text-xs leading-relaxed', i === 0 ? 'text-white/80' : 'text-ink-500')}>{g.text}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-ink-700 bg-ink-950/60 px-5 py-3 text-sm font-bold">
            <Link to="/kurslar" className="inline-flex items-center gap-1.5 text-brand-700 hover:underline">
              {t('nav.allCourses')}
              <Icon name="arrowRight" className="size-4" />
            </Link>
            <Link to="/yonalishlar" className="text-ink-300 hover:text-brand-700">{t('nav.allDirections')}</Link>
          </div>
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

  const item = 'flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold text-ink-300 hover:bg-emerald-50 hover:text-brand-700'
  return (
    <div ref={wrap} className="relative">
      <button
        ref={btn}
        type="button"
        aria-expanded={open}
        aria-controls="user-menu"
        aria-label={t('layout.userMenu')}
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-full border border-ink-700 bg-ink-900 p-1 text-sm font-semibold text-ink-100 transition hover:border-brand-300 sm:pr-3"
      >
        <Avatar name={user.firstName} src={user.avatarUrl} className="size-8 text-xs" />
        <span className="hidden max-w-28 truncate sm:block">{user.firstName}</span>
        <Icon name="chevronDown" className="hidden size-4 text-ink-500 sm:block" />
      </button>
      {open && (
        <div id="user-menu" className="animate-pop absolute top-full right-0 mt-2 w-64 rounded-3xl border border-ink-700 bg-ink-900 p-2 shadow-pop">
          <div className="px-3 pt-2 pb-3">
            <p className="truncate font-bold text-ink-100">{user.firstName}</p>
            <p className="text-xs text-ink-500">{t(`user.roles.${user.role}`)}</p>
          </div>
          <Link to="/panel" className={item}><Icon name="grid" />{t('user.dashboard')}</Link>
          <Link to="/kalendar" className={item}><Icon name="calendar" />{t('nav.calendar')}</Link>
          <Link to="/profil" className={item}><Icon name="user" />{t('user.profile')}</Link>
          {user.role === 'admin' && <Link to="/admin" className={item}><Icon name="shield" />{t('layout.adminPanel')}</Link>}
          <div className="my-1 border-t border-ink-700" />
          <button type="button" onClick={logout} className={cx(item, 'w-full hover:bg-emerald-50 hover:text-ink-100')}>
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
  const cat = useCatalog()
  const row = 'flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-semibold text-ink-100 hover:bg-emerald-50'

  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={t('nav.menu')}>
      <button type="button" tabIndex={-1} className="absolute inset-0 bg-scrim/40 backdrop-blur-sm" aria-label={t('layout.closeMenu')} onClick={onClose} />
      <div ref={panel} tabIndex={-1} className="absolute inset-y-0 right-0 flex w-80 max-w-[88vw] flex-col overflow-y-auto bg-ink-900 p-4 shadow-2xl outline-none">
        <div className="mb-3 flex items-center justify-between">
          <Logo />
          <button type="button" onClick={onClose} className="grid size-10 place-items-center rounded-full text-ink-300 hover:bg-emerald-50" aria-label={t('layout.closeMenu')}>
            <Icon name="close" />
          </button>
        </div>
        <nav aria-label={t('nav.menu')} className="space-y-1">
          {/* Desktopda bosh sahifaga logotip olib boradi; telefonda aniq band ham bo'lgani qulay */}
          <NavLink to="/" end onClick={onClose} className={cx(row, 'aria-[current=page]:bg-brand-50 aria-[current=page]:text-brand-700')}>
            <Icon name="home" />
            {t('layout.home')}
          </NavLink>
          <details className="group/courses rounded-2xl" open>
            <summary className={cx(row, 'cursor-pointer list-none justify-between')}>
              <span className="flex items-center gap-3"><Icon name="book" />{t('nav.courses')}</span>
              <Icon name="chevronDown" className="size-4 transition group-open/courses:rotate-180" />
            </summary>
            <div className="mt-1 mb-2 space-y-0.5 pl-3">
              {cat.subjects.map((g) => (
                <details key={g.id} name="mobile-groups" className="group/g">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3 text-sm font-semibold text-ink-300 hover:bg-emerald-50 hover:text-brand-700">
                    <span className="flex items-center gap-2.5"><Icon name={g.icon} className="size-4.5" />{g.label}</span>
                    <Icon name="chevronDown" className="size-4 transition group-open/g:rotate-180" />
                  </summary>
                  <ul className="mt-0.5 mb-1 space-y-0.5 pl-7">
                    {g.directions.map((d) => (
                      <li key={d.id}>
                        <Link to={d.href} onClick={onClose} className="flex min-h-10 items-center rounded-xl px-3 text-sm text-ink-300 hover:bg-emerald-50 hover:text-brand-700">{d.label}</Link>
                      </li>
                    ))}
                    <li>
                      <Link to={g.href} onClick={onClose} className="flex min-h-10 items-center rounded-xl px-3 text-sm font-bold text-brand-700 hover:bg-emerald-50">{t('nav.allInGroup', { name: g.label })} →</Link>
                    </li>
                  </ul>
                </details>
              ))}
              <Link to="/kurslar" onClick={onClose} className="flex min-h-11 items-center rounded-xl px-3 text-sm font-bold text-brand-700 hover:bg-emerald-50">{t('nav.allCourses')} →</Link>
              <Link to="/yonalishlar" onClick={onClose} className="flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-ink-300 hover:bg-emerald-50">{t('nav.allDirections')}</Link>
            </div>
          </details>
          {cat.goals.map((g) => (
            <Link key={g.id} to={g.href} onClick={onClose} className={row}>
              <Icon name={g.icon} />
              {g.label}
            </Link>
          ))}
          <div className="my-2 border-t border-ink-700" />
          {[TEACH_LINK, { to: '/qanday-ishlaydi', key: 'nav.howItWorks', icon: 'sparkle' as const }, { to: '/yordam', key: 'nav.help', icon: 'help' as const }].map((it) => (
            <Link key={it.to} to={it.to} onClick={onClose} className={cx(row, 'font-medium text-ink-300')}>
              {it.icon && <Icon name={it.icon} />}
              {t(it.key)}
            </Link>
          ))}
        </nav>
        <div className="mt-auto space-y-2 border-t border-ink-700 pt-4">
          <div className="flex items-center justify-between px-3 text-sm text-ink-500">
            {t('lang.label')}
            <LanguageSwitcher />
          </div>
          <ThemeToggle withLabel />
          {user ? (
            <>
              <Link to="/panel" onClick={onClose} className={row}><Icon name="grid" />{t('user.dashboard')}</Link>
              <Link to="/kalendar" onClick={onClose} className={row}><Icon name="calendar" />{t('nav.calendar')}</Link>
              <Link to="/profil" onClick={onClose} className={row}><Icon name="user" />{t('user.profile')}</Link>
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

/** wide: yon panelli sahifalarda navbar ham shu maket eniga teng, logotip panel ustida turadi */
export function Header({ wide = false }: { wide?: boolean }) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const { pathname } = useLocation()
  useEffect(close, [pathname, close])
  const cat = useCatalog()
  const activeGoal = useActiveGoal(cat)

  return (
    <header className="sticky top-0 z-40 border-b border-ink-700 bg-ink-900/90 backdrop-blur-md">
      <div className={cx('mx-auto flex h-16 w-full items-center gap-3 px-5 sm:gap-6', wide ? 'max-w-[1440px]' : 'max-w-7xl lg:px-8')}>
        <Logo />
        <nav className="hidden flex-1 items-center gap-0.5 lg:flex" aria-label={t('nav.menu')}>
          {user && (
            <NavLink to="/panel" className={navCls}>
              {t('sidebar.dashboard')}
            </NavLink>
          )}
          <CoursesMenu />
          {cat.goals.map((g) => (
            <NavLink key={g.id} to={g.href} className={() => navCls({ isActive: g.href === '/attestatsiya' ? pathname.startsWith('/attestatsiya') : activeGoal === g.id })}>
              {g.label}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <NavLink to={TEACH_LINK.to} className={({ isActive }) => cx('hidden rounded-full px-3 py-2 text-sm font-medium xl:block', isActive ? 'text-brand-700' : 'text-ink-500 hover:text-ink-100')}>
            {t(TEACH_LINK.key)}
          </NavLink>
          {/* Telefonda kirgan foydalanuvchi uchun joy tor: mavzu tugmasi mobil menyuda turadi */}
          <span className={cx(user && 'hidden sm:block')}>
            <ThemeToggle />
          </span>
          <NotificationBell />
          <span className="hidden sm:block"><LanguageSwitcher /></span>
          {user ? (
            <UserMenu />
          ) : (
            <>
              <Link to="/kirish" className="hidden rounded-full px-3 py-2 text-sm font-semibold text-ink-100 hover:bg-emerald-50 sm:block">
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
            className="grid size-10 place-items-center rounded-full text-ink-100 hover:bg-emerald-50 lg:hidden"
            aria-expanded={open}
            aria-label={t('layout.openMenu')}
            onClick={() => setOpen(true)}
          >
            <Icon name="menu" />
          </button>
        </div>
      </div>
      {/* Portal: header'dagi backdrop-blur fixed elementlarni header ichiga qamab qo'yadi */}
      {open && createPortal(<MobileNav onClose={close} />, document.body)}
    </header>
  )
}
