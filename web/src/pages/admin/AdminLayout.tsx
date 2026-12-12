import { NavLink, Outlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

const TABS = [
  { to: 'laboratoriyalar', key: 'admin.nav.labs' },
  { to: 'kurslar', key: 'admin.nav.courses' },
  { to: 'fanlar', key: 'admin.nav.subjects' },
  { to: 'bannerlar', key: 'admin.nav.banners' },
  { to: 'foydalanuvchilar', key: 'admin.nav.users' },
]

export function AdminLayout() {
  const { t } = useTranslation()
  return (
    <section className="mx-auto max-w-7xl px-5 py-10">
      <h1 className="text-3xl font-extrabold text-ink-100">{t('admin.title')}</h1>
      <nav className="mt-6 flex gap-1 overflow-x-auto border-b border-ink-100/10">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            className={({ isActive }) =>
              `-mb-px border-b-2 px-4 py-3 text-sm font-semibold whitespace-nowrap ${isActive ? 'border-brand-500 text-ink-100' : 'border-transparent text-ink-300 hover:text-ink-100'}`
            }
          >
            {t(tab.key)}
          </NavLink>
        ))}
      </nav>
      <div className="mt-8">
        <Outlet />
      </div>
    </section>
  )
}
