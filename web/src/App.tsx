import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { Header } from './components/Header'
import { HomePage } from './pages/HomePage'
import { PlaceholderPage } from './pages/PlaceholderPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { LoginPage } from './pages/LoginPage'
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })))
import { RequireAuth } from './components/RequireAuth'
import { PanelLayout } from './components/PanelLayout'
import { Footer } from './components/site/Footer'
import { FieldsPage } from './pages/FieldsPage'
import { BlogPage } from './pages/BlogPage'
import { BlogPostPage } from './pages/BlogPostPage'
import { ContactPage } from './pages/ContactPage'
const AdminBlogPage = lazy(() => import('./pages/admin/AdminBlogPage').then((m) => ({ default: m.AdminBlogPage })))
const AdminLeadsPage = lazy(() => import('./pages/admin/AdminLeadsPage').then((m) => ({ default: m.AdminLeadsPage })))
import { CoursesPage } from './pages/CoursesPage'
import { CoursePage } from './pages/CoursePage'
const LabPage = lazy(() => import('./pages/LabPage').then((m) => ({ default: m.LabPage })))
const CalendarPage = lazy(() => import('./pages/CalendarPage').then((m) => ({ default: m.CalendarPage })))
import { AttestationPage } from './pages/AttestationPage'
import { SubjectPage } from './pages/SubjectPage'
const AdminFieldsPage = lazy(() => import('./pages/admin/AdminFieldsPage').then((m) => ({ default: m.AdminFieldsPage })))
const AdminSubjectsPage = lazy(() => import('./pages/admin/AdminSubjectsPage').then((m) => ({ default: m.AdminSubjectsPage })))
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout').then((m) => ({ default: m.AdminLayout })))
const AdminLabsPage = lazy(() => import('./pages/admin/AdminLabsPage').then((m) => ({ default: m.AdminLabsPage })))
const AdminLabEditPage = lazy(() => import('./pages/admin/AdminLabEditPage').then((m) => ({ default: m.AdminLabEditPage })))
const AdminCoursesPage = lazy(() => import('./pages/admin/AdminCoursesPage').then((m) => ({ default: m.AdminCoursesPage })))
const AdminBannersPage = lazy(() => import('./pages/admin/AdminBannersPage').then((m) => ({ default: m.AdminBannersPage })))
const AdminUsersPage = lazy(() => import('./pages/admin/AdminUsersPage').then((m) => ({ default: m.AdminUsersPage })))

function Layout() {
  const { pathname } = useLocation()
  // Yangi sahifaga o'tganda yuqoridan boshlanadi
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return (
    <div className="min-h-dvh">
      <Header />
      <main>
        <Outlet />
      </main>
    </div>
  )
}

function PublicLayout() {
  return (
    <>
      <Outlet />
      <Footer />
    </>
  )
}

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route element={<PublicLayout />}>
          <Route index element={<HomePage />} />
          <Route path="sohalar" element={<FieldsPage />} />
          <Route path="sohalar/:field" element={<FieldsPage />} />
          <Route path="sohalar/:field/:section" element={<FieldsPage />} />
          <Route path="talim/*" element={<Navigate to="/sohalar" replace />} />
          <Route path="yonalishlar" element={<Navigate to="/sohalar" replace />} />
          <Route path="kurslar" element={<CoursesPage />} />
          <Route path="kurslar/:slug" element={<CoursePage />} />
          <Route path="attestatsiya" element={<AttestationPage />} />
          <Route path="attestatsiya/:slug" element={<SubjectPage />} />
          <Route path="blog" element={<BlogPage />} />
          <Route path="blog/:slug" element={<BlogPostPage />} />
          <Route path="boglanish" element={<ContactPage />} />
          <Route path="qanday-ishlaydi" element={<PlaceholderPage titleKey="nav.howItWorks" />} />
          <Route path="oqituvchilar" element={<PlaceholderPage titleKey="nav.forTeachers" />} />
          <Route path="yordam" element={<Navigate to="/boglanish" replace />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
        <Route path="lab/:id" element={<RequireAuth><Suspense fallback={<div className="p-10 text-ink-500">…</div>}><LabPage /></Suspense></RequireAuth>} />
        <Route path="kirish" element={<LoginPage />} />
        <Route element={<RequireAuth><PanelLayout /></RequireAuth>}>
          <Route path="panel" element={<DashboardPage />} />
          <Route path="kalendar" element={<CalendarPage />} />
          <Route path="admin" element={<RequireAuth roles={['admin']}><Suspense fallback={<div className="p-10 text-ink-500">…</div>}><AdminLayout /></Suspense></RequireAuth>}>
            <Route index element={<Navigate to="laboratoriyalar" replace />} />
            <Route path="laboratoriyalar" element={<AdminLabsPage />} />
            <Route path="laboratoriyalar/:id" element={<AdminLabEditPage />} />
            <Route path="kurslar" element={<AdminCoursesPage />} />
            <Route path="sohalar" element={<AdminFieldsPage />} />
            <Route path="fanlar" element={<AdminSubjectsPage />} />
            <Route path="bannerlar" element={<AdminBannersPage />} />
            <Route path="foydalanuvchilar" element={<AdminUsersPage />} />
            <Route path="blog" element={<AdminBlogPage />} />
            <Route path="arizalar" element={<AdminLeadsPage />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  )
}
