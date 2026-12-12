import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

/** Admin bo'limlari endi chap sidebar orqali tanlanadi (PanelLayout). */
export function AdminLayout() {
  const { t } = useTranslation()
  return (
    <section className="px-5 py-8 lg:px-10">
      <p className="text-xs font-bold tracking-[0.16em] text-brand-600 uppercase">{t('admin.title')}</p>
      <div className="mt-4">
        <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-ink-800" />}>
          <Outlet />
        </Suspense>
      </div>
    </section>
  )
}
