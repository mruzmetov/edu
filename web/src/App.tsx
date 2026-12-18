import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { Header } from './components/layout/Header'
import { HomePage } from './pages/public/HomePage'
import { PlaceholderPage } from './pages/public/PlaceholderPage'
import { NotFoundPage } from './pages/public/NotFoundPage'
import { LoginPage } from './pages/public/LoginPage'
import { DashboardPage } from './pages/panel/DashboardPage'
import { RequireAuth } from './components/layout/RequireAuth'
import { PanelLayout } from './components/layout/PanelLayout'
import { CoursesPage } from './pages/public/CoursesPage'
import { CoursePage } from './pages/public/CoursePage'
import { LabPage } from './pages/learn/LabPage'
import { CalendarPage } from './pages/panel/CalendarPage'
import { AttestationPage } from './pages/public/AttestationPage'
import { SubjectPage } from './pages/public/SubjectPage'
import { AdminSubjectsPage } from './pages/admin/AdminSubjectsPage'
import { AdminLayout } from './pages/admin/AdminLayout'
import { AdminLabsPage } from './pages/admin/AdminLabsPage'
import { AdminLabEditPage } from './pages/admin/AdminLabEditPage'
import { AdminCoursesPage } from './pages/admin/AdminCoursesPage'
import { AdminBannersPage } from './pages/admin/AdminBannersPage'
import { AdminUsersPage } from './pages/admin/AdminUsersPage'

function Layout() {
  return (
    <div className="min-h-dvh">
      <Header />
      <main>
        <Outlet />
      </main>
    </div>
  )
}

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="yonalishlar" element={<PlaceholderPage titleKey="nav.directions" />} />
        <Route path="kurslar" element={<CoursesPage />} />
        <Route path="kurslar/:slug" element={<CoursePage />} />
        <Route path="lab/:id" element={<RequireAuth><LabPage /></RequireAuth>} />
        <Route path="attestatsiya" element={<AttestationPage />} />
        <Route path="attestatsiya/:slug" element={<SubjectPage />} />
        <Route path="qanday-ishlaydi" element={<PlaceholderPage titleKey="nav.howItWorks" />} />
        <Route path="oqituvchilar" element={<PlaceholderPage titleKey="nav.forTeachers" />} />
        <Route path="yordam" element={<PlaceholderPage titleKey="nav.help" />} />
        <Route path="kirish" element={<LoginPage />} />
        <Route element={<RequireAuth><PanelLayout /></RequireAuth>}>
          <Route path="panel" element={<DashboardPage />} />
          <Route path="kalendar" element={<CalendarPage />} />
          <Route path="admin" element={<RequireAuth roles={['admin']}><AdminLayout /></RequireAuth>}>
            <Route index element={<Navigate to="laboratoriyalar" replace />} />
            <Route path="laboratoriyalar" element={<AdminLabsPage />} />
            <Route path="laboratoriyalar/:id" element={<AdminLabEditPage />} />
            <Route path="kurslar" element={<AdminCoursesPage />} />
            <Route path="fanlar" element={<AdminSubjectsPage />} />
            <Route path="bannerlar" element={<AdminBannersPage />} />
            <Route path="foydalanuvchilar" element={<AdminUsersPage />} />
          </Route>
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
