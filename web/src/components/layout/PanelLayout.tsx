import { PageFallback } from './PageFallback'
import { Suspense, useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../lib/auth'
import { Icon, type IconName } from '../icons/Icon'
import { Avatar, cx } from '../ui'

type Item = { to: string; label: string; icon: IconName; end?: boolean }

/**
 * Kabinet maketi: chap ikonli sidebar (asosiy bo'lim + admin uchun boshqaruv), yumshoq lilak fon.
 * lg dan kichik ekranda sidebar modal panel bo'lib ochiladi.
 */
export function PanelLayout() {
  const { t } = useTranslation()
  const { user, logout } = useAuth()
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const openBtn = useRef<HTMLButtonElement>(null)
  const drawer = useRef<HTMLDivElement>(null)

  useEffect(() => setOpen(false), [location.pathname])
  useEffect(() => {
    if (!open) return
    drawer.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        openBtn.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  if (!user) return null

  const main: Item[] = [
    { to: '/panel', label: t('sidebar.dashboard'), icon: 'home', end: true },
    { to: '/takrorlash', label: t('sidebar.review'), icon: 'target' },
    { to: '/reyting', label: t('sidebar.leaderboard'), icon: 'trend' },
    { to: '/kalendar', label: t('nav.calendar'), icon: 'calendar' },
    { to: '/kurslar', label: t('nav.courses'), icon: 'book' },
    { to: '/attestatsiya', label: t('nav.attestation'), icon: 'award' },
    { to: '/profil', label: t('user.profile'), icon: 'user' },
  ]
  const manage: Item[] =
    user.role === 'admin'
      ? [
          { to: '/admin/laboratoriyalar', label: t('admin.nav.labs'), icon: 'flask' },
          { to: '/admin/kurslar', label: t('admin.nav.courses'), icon: 'layers' },
          { to: '/admin/fanlar', label: t('admin.nav.subjects'), icon: 'list' },
          { to: '/admin/bannerlar', label: t('admin.nav.banners'), icon: 'image' },
          { to: '/admin/foydalanuvchilar', label: t('admin.nav.users'), icon: 'users' },
          { to: '/admin/chatlar', label: t('admin.nav.chats'), icon: 'chat' },
          { to: '/admin/elonlar', label: t('admin.nav.announcements'), icon: 'megaphone' },
          { to: '/admin/sertifikatlar', label: t('admin.nav.certificates'), icon: 'award' },
        ]
      : user.role === 'teacher'
        ? [
            { to: '/oqituvchi/kurslar', label: t('adminUi.teach.nav.courses'), icon: 'layers' },
            { to: '/oqituvchi/laboratoriyalar', label: t('adminUi.teach.nav.labs'), icon: 'flask' },
          ]
        : []

  const link = (it: Item) => (
    <li key={it.to}>
      <NavLink
        to={it.to}
        end={it.end}
        className={({ isActive }) =>
          cx(
            'group flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold transition',
            isActive ? 'bg-brand-500 text-white shadow-md shadow-brand-500/25' : 'text-ink-300 hover:bg-brand-50 hover:text-brand-700',
          )
        }
      >
        <Icon name={it.icon} />
        <span className="truncate">{it.label}</span>
      </NavLink>
    </li>
  )

  const group = (title: string, items: Item[]) => (
    <div>
      <p className="px-3 pb-2 text-[11px] font-bold tracking-[0.16em] text-ink-500 uppercase">{title}</p>
      <ul className="space-y-1">{items.map(link)}</ul>
    </div>
  )

  const sidebar = (
    <div className="flex h-full flex-col gap-6 p-4">
      <div className="flex items-center gap-3 rounded-3xl bg-gradient-to-br from-lavender-300/70 to-rose-300/40 p-3">
        <Avatar name={user.firstName} src={user.avatarUrl} shape="rounded" className="size-11 text-sm shadow-md shadow-brand-500/30" />
        <span className="min-w-0">
          <span className="block truncate text-sm font-bold text-ink-100">{user.firstName}</span>
          <span className="block text-xs text-ink-500">{t(`user.roles.${user.role}`)}</span>
        </span>
      </div>
      <nav aria-label={t('sidebar.label')} className="flex-1 space-y-6 overflow-y-auto">
        {group(t('sidebar.main'), main)}
        {manage.length > 0 && group(t('sidebar.manage'), manage)}
      </nav>
      <button
        type="button"
        onClick={logout}
        className="flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold text-ink-300 transition hover:bg-rose-300/30 hover:text-ink-100"
      >
        <Icon name="logout" />
        {t('user.logout')}
      </button>
    </div>
  )

  return (
    <div className="panel-bg min-h-[calc(100dvh-4rem)]">
      <div className="mx-auto flex max-w-[1440px]">
        <aside className="sticky top-16 hidden h-[calc(100dvh-4rem)] w-64 shrink-0 border-r border-ink-100/8 bg-ink-900/80 backdrop-blur lg:block">{sidebar}</aside>

        {open && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={t('sidebar.label')}>
            <button type="button" className="absolute inset-0 bg-scrim/40 backdrop-blur-sm" aria-label={t('sidebar.close')} onClick={() => setOpen(false)} />
            <div ref={drawer} tabIndex={-1} className="relative h-full w-72 max-w-[85vw] bg-ink-900 shadow-2xl outline-none">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="absolute top-4 right-4 grid size-9 place-items-center rounded-full text-ink-300 hover:bg-ink-800"
                aria-label={t('sidebar.close')}
              >
                <Icon name="close" />
              </button>
              <div className="h-full pt-10">{sidebar}</div>
            </div>
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="px-5 pt-5 lg:hidden">
            <button
              ref={openBtn}
              type="button"
              onClick={() => setOpen(true)}
              className="flex items-center gap-2 rounded-full border border-ink-100/12 bg-ink-900 px-4 py-2 text-sm font-semibold text-ink-100"
              aria-label={t('sidebar.open')}
            >
              <Icon name="menu" />
              {t('nav.menu')}
            </button>
          </div>
          <Suspense fallback={<PageFallback />}>
            <Outlet />
          </Suspense>
        </div>
      </div>
    </div>
  )
}
