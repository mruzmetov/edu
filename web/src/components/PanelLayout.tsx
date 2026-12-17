import type { IconType } from 'react-icons'
import { Suspense, useEffect, useState, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../lib/auth'
import { LuBookOpen, LuCalendarDays, LuFlaskConical, LuGraduationCap, LuHouse, LuImage, LuInbox, LuLayers, LuLayoutGrid, LuListChecks, LuLogOut, LuMenu, LuNewspaper, LuUsers, LuX } from 'react-icons/lu'

type Item = { to: string; label: string; icon: ReactNode; end?: boolean }

const ic = (Icon: IconType) => <Icon className="size-5 shrink-0" aria-hidden="true" />

const ICONS = {
  home: ic(LuHouse),
  calendar: ic(LuCalendarDays),
  book: ic(LuBookOpen),
  award: ic(LuGraduationCap),
  flask: ic(LuFlaskConical),
  layers: ic(LuLayers),
  fields: ic(LuLayoutGrid),
  list: ic(LuListChecks),
  image: ic(LuImage),
  users: ic(LuUsers),
  news: ic(LuNewspaper),
  inbox: ic(LuInbox),
  logout: ic(LuLogOut),
  menu: ic(LuMenu),
  close: ic(LuX),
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
          { to: '/admin/sohalar', label: t('admin.nav.fields'), icon: ICONS.fields },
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
      <div className="flex items-center gap-3 rounded-2xl bg-lavender-100 p-3">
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
        className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink-300 transition hover:bg-lavender-100 hover:text-ink-100"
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
        <Suspense fallback={<div className="p-10 text-ink-500">…</div>}>
          <Outlet />
        </Suspense>
      </div>
    </div>
  )
}
