import { PageFallback } from './PageFallback'
import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../lib/auth'
import { useCatalog } from '../../lib/catalog'
import { Icon, type IconName } from '../icons/Icon'
import { Avatar, cx } from '../ui'

type Item = { to: string; label: string; icon: IconName; end?: boolean }

/**
 * Kabinet maketi: chap ikonli sidebar (asosiy bo'lim + admin uchun boshqaruv), juda och kulrang fon.
 * lg dan kichik ekranda sidebar modal panel bo'lib ochiladi.
 */
export function PanelLayout() {
  const { t } = useTranslation()
  const { user, logout } = useAuth()
  const location = useLocation()
  const cat = useCatalog()
  const [open, setOpen] = useState(false)
  const [coursesOpen, setCoursesOpen] = useState(false)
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
    { to: '/profil', label: t('user.profile'), icon: 'user' },
  ]
  // «Kurslar» ochiladigan bo'lim: butun katalog va maqsad bo'yicha bo'limlar
  const courses = [{ to: '/kurslar', label: t('nav.allCourses') }, ...cat.goals.map((g) => ({ to: g.href, label: g.label }))]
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

  const row = 'flex w-full items-center gap-2.5 rounded-xl pr-3 text-left text-sm font-medium transition'
  const tile = 'grid size-10 shrink-0 place-items-center rounded-xl transition'

  const link = (it: Item) => (
    <li key={it.to}>
      <NavLink
        to={it.to}
        end={it.end}
        className={({ isActive }) =>
          cx(
            row,
            isActive ? 'bg-brand-50 text-brand-600' : 'text-ink-100 hover:bg-emerald-50',
          )
        }
      >
        {({ isActive }) => (
          <>
            <span className={cx(tile, isActive ? 'bg-brand-500 text-white' : 'bg-brand-50 text-brand-600')}>
              <Icon name={it.icon} />
            </span>
            <span className="truncate">{it.label}</span>
          </>
        )}
      </NavLink>
    </li>
  )

  const coursesItem = (
    <li>
      <button type="button" onClick={() => setCoursesOpen(!coursesOpen)} aria-expanded={coursesOpen} className={cx(row, 'text-ink-100 hover:bg-emerald-50')}>
        <span className={cx(tile, 'bg-brand-50 text-brand-600')}>
          <Icon name="book" />
        </span>
        <span className="flex-1 truncate">{t('nav.courses')}</span>
        <Icon name="chevronDown" className={cx('size-4 text-ink-500 transition-transform', coursesOpen && 'rotate-180')} />
      </button>
      {coursesOpen && (
        <ul className="mt-1 space-y-0.5">
          {courses.map((c) => (
            <li key={c.to}>
              <Link to={c.to} className={cx(row, 'text-ink-300 hover:bg-emerald-50 hover:text-ink-100')}>
                <span className="grid size-10 shrink-0 place-items-center text-brand-600">
                  <Icon name="list" className="size-4.5" />
                </span>
                <span className="truncate">{c.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </li>
  )

  const group = (title: string, items: Item[], extra?: ReactNode) => (
    <div>
      <p className="px-3 pb-2 text-[11px] font-bold tracking-[0.16em] text-ink-500 uppercase">{title}</p>
      <ul className="space-y-1.5">
        {items.slice(0, 1).map(link)}
        {extra}
        {items.slice(1).map(link)}
      </ul>
    </div>
  )

  const sidebar = (
    <div className="flex h-full flex-col gap-6 p-4">
      <div className="flex items-center gap-3 rounded-2xl bg-emerald-50 p-3">
        <Avatar name={user.firstName} src={user.avatarUrl} shape="rounded" className="size-11 bg-ink-900 text-sm" />
        <span className="min-w-0">
          <span className="block truncate text-sm font-bold text-ink-100">{user.firstName}</span>
          <span className="block text-xs text-ink-500">{t(`user.roles.${user.role}`)}</span>
        </span>
      </div>
      <nav aria-label={t('sidebar.label')} className="flex-1 space-y-6 overflow-y-auto">
        {group(t('sidebar.main'), main, coursesItem)}
        {manage.length > 0 && group(t('sidebar.manage'), manage)}
      </nav>
      <button
        type="button"
        onClick={logout}
        className={cx(row, 'text-ink-300 hover:bg-emerald-50 hover:text-ink-100')}
      >
        <span className={cx(tile, 'bg-ink-800')}>
          <Icon name="logout" />
        </span>
        {t('user.logout')}
      </button>
    </div>
  )

  return (
    <div className="panel-bg min-h-[calc(100dvh-4rem)]">
      <div className="mx-auto flex max-w-[1440px]">
        <aside className="sticky top-16 hidden h-[calc(100dvh-4rem)] w-64 shrink-0 border-r border-ink-700 bg-ink-900 lg:block">{sidebar}</aside>

        {open && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={t('sidebar.label')}>
            <button type="button" className="absolute inset-0 bg-scrim/40 backdrop-blur-sm" aria-label={t('sidebar.close')} onClick={() => setOpen(false)} />
            <div ref={drawer} tabIndex={-1} className="relative h-full w-72 max-w-[85vw] bg-ink-900 shadow-2xl outline-none">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="absolute top-4 right-4 grid size-9 place-items-center rounded-full text-ink-300 hover:bg-emerald-50"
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
              className="flex items-center gap-2 rounded-full border border-ink-700 bg-ink-900 px-4 py-2 text-sm font-semibold text-ink-100"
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
