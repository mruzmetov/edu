import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Logo } from './Logo'
import { LanguageSwitcher } from './LanguageSwitcher'
import { ArrowIcon } from './ArrowIcon'
import { useAuth } from '../lib/auth'
import { fieldHref, sectionHref, useFields } from '../lib/fields'
import { pickIcon } from '../lib/icons'
import { LuArrowRight, LuChevronDown, LuChevronRight, LuMenu, LuX } from 'react-icons/lu'

const linkCls = ({ isActive }: { isActive: boolean }) =>
  `rounded-full px-4 py-2 text-sm font-semibold transition ${isActive ? 'bg-brand-500/10 text-brand-600' : 'text-ink-300 hover:text-ink-100'}`

/** "Sohalar" ochiladigan menyusi: chapda sohalar, o'ngda tanlangan sohaning bo'limlari */
function FieldsMenu() {
  const { t } = useTranslation()
  const fields = useFields()
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState(0)
  const ref = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()
  const active = pathname.startsWith('/sohalar') || pathname.startsWith('/attestatsiya')

  useEffect(() => {
    setOpen(false)
  }, [pathname])
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  const field = fields?.[current]

  return (
    <div ref={ref} className="relative" onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen(true)}
        onMouseEnter={() => setOpen(true)}
        className={`flex items-center gap-1 ${linkCls({ isActive: active })}`}
      >
        {t('nav.fields')}
        <LuChevronDown className={`size-4 transition ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="absolute top-full left-1/2 z-40 w-[760px] -translate-x-1/2 pt-3">
          <div className="grid grid-cols-[230px_1fr] overflow-hidden rounded-3xl border border-ink-100/10 bg-ink-900 shadow-2xl shadow-ink-100/10">
            <ul className="space-y-1 bg-lavender-100 p-3">
              {(fields ?? []).map((f, i) => {
                const Icon = pickIcon(f.slug, f.icon)
                return (
                  <li key={f.slug}>
                    <Link
                      to={fieldHref(f.slug)}
                      onMouseEnter={() => setCurrent(i)}
                      onFocus={() => setCurrent(i)}
                      className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-bold transition ${i === current ? 'bg-ink-900 text-brand-600 shadow-sm' : 'text-ink-100 hover:bg-ink-900/60'}`}
                    >
                      <Icon className="size-5 shrink-0" aria-hidden="true" />
                      <span className="flex-1">{f.name}</span>
                      <LuChevronRight className="size-4 text-ink-500" aria-hidden="true" />
                    </Link>
                  </li>
                )
              })}
              <li>
                <Link to="/sohalar" className="mt-2 flex items-center gap-2 px-3 py-2 text-sm font-semibold text-brand-600 hover:underline">
                  {t('nav.allFields')} <LuArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </li>
            </ul>
            <div className="max-h-[420px] overflow-y-auto p-4">
              {field && (
                <>
                  <p className="px-2 text-xs font-bold tracking-wide text-ink-500 uppercase">{field.name}</p>
                  {field.description && <p className="mt-1 px-2 text-xs text-ink-500">{field.description}</p>}
                  <div className="mt-3 grid grid-cols-2 gap-1">
                    {field.sections.map((s) => {
                      const Icon = pickIcon(s.slug, s.icon)
                      return (
                        <Link key={s.slug} to={sectionHref(field.slug, s.slug)} className="flex items-center gap-3 rounded-2xl p-2.5 transition hover:bg-ink-800">
                          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-lavender-100 text-brand-600" aria-hidden="true">
                            <Icon className="size-[18px]" />
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold text-ink-100">{s.name}</span>
                            <span className="block text-xs text-ink-500">{t('fields.courseCount', { count: s.courseCount })}</span>
                          </span>
                        </Link>
                      )
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function MobileFields() {
  const fields = useFields()
  return (
    <div className="grid grid-cols-1 gap-1 sm:grid-cols-3">
      {(fields ?? []).map((f) => {
        const Icon = pickIcon(f.slug, f.icon)
        return (
          <Link key={f.slug} to={fieldHref(f.slug)} className="flex items-center gap-2 rounded-xl py-2 text-sm text-ink-100">
            <Icon className="size-4 shrink-0 text-brand-600" aria-hidden="true" />
            {f.name}
          </Link>
        )
      })}
    </div>
  )
}

export function Header() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const { user } = useAuth()
  const { pathname } = useLocation()
  useEffect(() => {
    setOpen(false)
  }, [pathname])

  return (
    <header className="sticky top-0 z-30 border-b border-ink-100/5 bg-ink-950/85 backdrop-blur">
      <div className="mx-auto grid h-16 max-w-7xl grid-cols-[1fr_auto] items-center gap-4 px-5 lg:grid-cols-[1fr_auto_1fr]">
        <Logo />

        <nav className="hidden items-center gap-1 lg:flex" aria-label={t('nav.menu')}>
          <NavLink to="/" end className={linkCls}>
            {t('nav.home')}
          </NavLink>
          <FieldsMenu />
          <NavLink to="/kurslar" className={linkCls}>
            {t('nav.courses')}
          </NavLink>
          <NavLink to="/blog" className={linkCls}>
            {t('nav.blog')}
          </NavLink>
          <NavLink to="/boglanish" className={linkCls}>
            {t('nav.contact')}
          </NavLink>
        </nav>

        <div className="flex items-center justify-end gap-3">
          <LanguageSwitcher />
          {user ? (
            <Link
              to="/panel"
              className="flex items-center gap-2 rounded-full border border-ink-100/10 bg-ink-900 py-1 pr-3 pl-1 text-sm font-semibold text-ink-100 hover:border-brand-400"
            >
              <span className="grid size-7 place-items-center rounded-full bg-brand-500 text-xs font-bold text-white">{user.firstName.slice(0, 1).toUpperCase()}</span>
              <span className="hidden sm:inline">{t('user.dashboard')}</span>
            </Link>
          ) : (
            <>
              <Link to="/kirish" className="hidden text-sm font-semibold text-ink-100 hover:text-brand-600 sm:block">
                {t('nav.login')}
              </Link>
              <Link
                to="/kirish"
                className="hidden items-center gap-2 rounded-full bg-brand-500 py-1.5 pr-1.5 pl-4 text-xs font-bold tracking-wide text-white uppercase shadow-md shadow-brand-500/25 transition hover:bg-brand-600 sm:flex"
              >
                {t('nav.register')}
                <span className="grid size-6 place-items-center rounded-full bg-white/20">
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
            {open ? <LuX className="size-5" aria-hidden="true" /> : <LuMenu className="size-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {open && (
        <nav id="mobile-nav" className="max-h-[75dvh] overflow-y-auto border-t border-ink-100/5 px-5 pb-5 lg:hidden" aria-label={t('nav.menu')}>
          <Link to="/" className="block py-2.5 text-sm font-semibold text-ink-100">
            {t('nav.home')}
          </Link>
          <p className="pt-2.5 pb-1 text-xs font-bold tracking-[0.16em] text-ink-500 uppercase">{t('nav.fields')}</p>
          <MobileFields />
          {(
            [
              ['/kurslar', 'nav.courses'],
              ['/blog', 'nav.blog'],
              ['/boglanish', 'nav.contact'],
            ] as const
          ).map(([to, key]) => (
            <Link key={to} to={to} className="block py-2.5 text-sm font-semibold text-ink-100">
              {t(key)}
            </Link>
          ))}
          <Link to={user ? '/panel' : '/kirish'} className="mt-3 block rounded-full bg-brand-500 py-2.5 text-center text-sm font-bold text-white">
            {user ? t('user.dashboard') : `${t('nav.login')} / ${t('nav.register')}`}
          </Link>
        </nav>
      )}
    </header>
  )
}
