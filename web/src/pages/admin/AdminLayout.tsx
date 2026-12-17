import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

/** Admin bo'limlari endi chap sidebar orqali tanlanadi (PanelLayout). */
export function AdminLayout() {
  const { t } = useTranslation()
  return (
    <section className="px-5 py-8 lg:px-10">
      <p className="inline-block rounded-full bg-rose-100 px-3 py-1 text-xs font-bold tracking-wide text-rose-700 uppercase">{t('admin.title')}</p>
      <div className="mt-4">
        <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-ink-800" />}>
          <Outlet />
        </Suspense>
      </div>
    </section>
  )
}
