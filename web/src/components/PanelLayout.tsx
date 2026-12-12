import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../lib/auth'

type Item = { to: string; label: string; icon: ReactNode; end?: boolean }

const svg = (d: string) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="size-5 shrink-0" aria-hidden="true">
    <path d={d} />
  </svg>
)

const ICONS = {
  home: svg('M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'),
  calendar: svg('M7 3v3M17 3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z'),
  book: svg('M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5'),
  award: svg('M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM8.5 14 7 22l5-3 5 3-1.5-8'),
  flask: svg('M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3M7 15h10'),
  layers: svg('M12 3 2 8l10 5 10-5zM2 13l10 5 10-5'),
  list: svg('M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01'),
  image: svg('M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM3 16l5-5 4 4 3-3 6 6M15.5 9.5h.01'),
  users: svg('M16 20v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 20v-1a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8'),
  news: svg('M4 4h13a1 1 0 0 1 1 1v14a2 2 0 0 0 2 2H6a2 2 0 0 1-2-2zM18 8h2a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2M8 8h6M8 12h6M8 16h4'),
  inbox: svg('M22 12h-6l-2 3h-4l-2-3H2M5.5 5h13l3.5 7v6a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-6z'),
  logout: svg('M15 3h4a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3'),
  menu: svg('M4 6h16M4 12h16M4 18h16'),
  close: svg('M6 6l12 12M18 6 6 18'),
}

/** Kabinet sahifalari uchun chap sidebar: barcha rollar uchun asosiy bo'lim, admin uchun boshqaruv bo'limi. */
export function PanelLayout() {
  const { t } = useTranslation()
  const { user, logout } = useAuth()
  const location = useLocation()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    setOpen(false)
  }, [location.pathname])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  if (!user) return null

  const main: Item[] = [
    { to: '/panel', label: t('sidebar.dashboard'), icon: ICONS.home, end: true },
    { to: '/kalendar', label: t('nav.calendar'), icon: ICONS.calendar },
    { to: '/kurslar', label: t('nav.courses'), icon: ICONS.book },
    { to: '/attestatsiya', label: t('nav.attestation'), icon: ICONS.award },
  ]
  const manage: Item[] =
    user.role === 'admin'
      ? [
          { to: '/admin/laboratoriyalar', label: t('admin.nav.labs'), icon: ICONS.flask },
          { to: '/admin/kurslar', label: t('admin.nav.courses'), icon: ICONS.layers },
          { to: '/admin/fanlar', label: t('admin.nav.subjects'), icon: ICONS.list },
          { to: '/admin/bannerlar', label: t('admin.nav.banners'), icon: ICONS.image },
          { to: '/admin/arizalar', label: t('admin.nav.leads'), icon: ICONS.inbox },
          { to: '/admin/blog', label: t('admin.nav.blog'), icon: ICONS.news },
          { to: '/admin/foydalanuvchilar', label: t('admin.nav.users'), icon: ICONS.users },
        ]
      : []

  const link = (it: Item) => (
    <li key={it.to}>
      <NavLink
        to={it.to}
        end={it.end}
        className={({ isActive }) =>
          `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
            isActive ? 'bg-brand-500 text-white shadow-md shadow-brand-500/25' : 'text-ink-300 hover:bg-ink-800 hover:text-ink-100'
          }`
        }
      >
        {it.icon}
        <span className="truncate">{it.label}</span>
      </NavLink>
    </li>
  )

  const sidebar = (
    <div className="flex h-full flex-col gap-6 p-4">
      <div className="flex items-center gap-3 rounded-2xl bg-gradient-to-br from-lavender-300/60 to-rose-300/40 p-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-500 text-sm font-bold text-white">
          {user.firstName.slice(0, 1).toUpperCase()}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-bold text-ink-100">{user.firstName}</span>
          <span className="block text-xs text-ink-500">{t(`user.roles.${user.role}`)}</span>
        </span>
      </div>
      <nav aria-label={t('sidebar.label')} className="flex-1 space-y-6 overflow-y-auto">
        <div>
          <p className="px-3 pb-2 text-[11px] font-bold tracking-[0.16em] text-ink-500 uppercase">{t('sidebar.main')}</p>
          <ul className="space-y-1">{main.map(link)}</ul>
        </div>
        {manage.length > 0 && (
          <div>
            <p className="px-3 pb-2 text-[11px] font-bold tracking-[0.16em] text-ink-500 uppercase">{t('sidebar.manage')}</p>
            <ul className="space-y-1">{manage.map(link)}</ul>
          </div>
        )}
      </nav>
      <button
        type="button"
        onClick={logout}
        className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink-300 transition hover:bg-rose-300/30 hover:text-ink-100"
      >
        {ICONS.logout}
        {t('user.logout')}
      </button>
    </div>
  )

  return (
    <div className="mx-auto flex max-w-[1440px]">
      <aside className="sticky top-16 hidden h-[calc(100dvh-4rem)] w-64 shrink-0 border-r border-ink-100/10 bg-ink-900 lg:block">{sidebar}</aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={t('sidebar.label')}>
          <button type="button" className="absolute inset-0 bg-ink-100/30 backdrop-blur-sm" aria-label={t('sidebar.close')} onClick={() => setOpen(false)} />
          <aside className="relative h-full w-72 max-w-[85vw] bg-ink-900 shadow-2xl">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute top-4 right-4 grid size-9 place-items-center rounded-full text-ink-300 hover:bg-ink-800"
              aria-label={t('sidebar.close')}
            >
              {ICONS.close}
            </button>
            <div className="h-full pt-10">{sidebar}</div>
          </aside>
        </div>
      )}

      <div className="min-w-0 flex-1">
        <div className="px-5 pt-5 lg:hidden">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex items-center gap-2 rounded-full border border-ink-100/15 bg-ink-900 px-4 py-2 text-sm font-semibold text-ink-100"
            aria-label={t('sidebar.open')}
          >
            {ICONS.menu}
            {t('nav.menu')}
          </button>
        </div>
        <Outlet />
      </div>
    </div>
  )
}
