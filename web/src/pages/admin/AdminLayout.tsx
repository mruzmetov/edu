import { Suspense } from 'react'
import { PageFallback } from '../../components/layout/PageFallback'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Icon } from '../../components/icons/Icon'
import { useScope } from './scope'

/** URL bo'lagi -> bo'lim nomi kaliti */
const SECTIONS: Record<string, string> = {
  laboratoriyalar: 'admin.nav.labs',
  kurslar: 'admin.nav.courses',
  fanlar: 'admin.nav.subjects',
  bannerlar: 'admin.nav.banners',
  foydalanuvchilar: 'admin.nav.users',
  chatlar: 'admin.nav.chats',
  elonlar: 'admin.nav.announcements',
  sertifikatlar: 'admin.nav.certificates',
}
/** O'qituvchi studiyasidagi bo'limlar */
const TEACHER_SECTIONS: Record<string, string> = {
  kurslar: 'adminUi.teach.nav.courses',
  laboratoriyalar: 'adminUi.teach.nav.labs',
}

/** Admin bo'limlari chap sidebar orqali tanlanadi (PanelLayout). Bu yerda: yo'l ko'rsatkichi va sahifa qobig'i. */
export function AdminLayout() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const [, , section, sub, leaf] = pathname.split('/')
  const scope = useScope()
  const sectionKey = section ? (scope.teacher ? TEACHER_SECTIONS : SECTIONS)[section] : undefined

  return (
    <section className="px-5 py-6 lg:px-10 lg:py-8">
      <nav aria-label={t('adminUi.breadcrumb')} className="mb-5">
        <ol className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-ink-500">
          <li className="flex items-center gap-1.5">
            <span className="grid size-6 place-items-center rounded-lg bg-brand-500 text-white" aria-hidden="true">
              <Icon name={scope.teacher ? 'book' : 'shield'} className="size-3.5" />
            </span>
            <span className="tracking-[0.12em] text-brand-700 uppercase">{scope.teacher ? t('adminUi.teach.title') : t('admin.title')}</span>
          </li>
          {sectionKey && (
            <li className="flex items-center gap-1.5">
              <Icon name="chevronRight" className="size-3.5 text-ink-500" />
              {sub ? (
                <Link to={`${scope.base}/${section}`} className="rounded hover:text-brand-700 hover:underline">
                  {t(sectionKey)}
                </Link>
              ) : (
                <span aria-current="page" className="text-ink-100">
                  {t(sectionKey)}
                </span>
              )}
            </li>
          )}
          {sectionKey && sub && (
            <li className="flex items-center gap-1.5">
              <Icon name="chevronRight" className="size-3.5 text-ink-500" />
              <span aria-current="page" className="text-ink-100">
                {leaf === 'oquvchilar' ? t('adminUi.students.title') : sub === 'yangi' ? t('adminUi.crumbs.new') : t('adminUi.crumbs.edit')}
              </span>
            </li>
          )}
        </ol>
      </nav>
      <Suspense fallback={<PageFallback />}>
        <Outlet />
      </Suspense>
    </section>
  )
}
