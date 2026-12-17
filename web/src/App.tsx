import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { Header } from './components/Header'
import { HomePage } from './pages/HomePage'
import { PlaceholderPage } from './pages/PlaceholderPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { LoginPage } from './pages/LoginPage'
import { DashboardPage } from './pages/DashboardPage'
import { RequireAuth } from './components/RequireAuth'
import { PanelLayout } from './components/PanelLayout'
import { CoursesPage } from './pages/CoursesPage'
import { CoursePage } from './pages/CoursePage'
import { LabPage } from './pages/LabPage'
import { CalendarPage } from './pages/CalendarPage'
import { AttestationPage } from './pages/AttestationPage'
import { SubjectPage } from './pages/SubjectPage'
import { AdminSubjectsPage } from './pages/admin/AdminSubjectsPage'
import { AdminLayout } from './pages/admin/AdminLayout'
import { AdminLabsPage } from './pages/admin/AdminLabsPage'
import { AdminLabEditPage } from './pages/admin/AdminLabEditPage'
import { AdminCoursesPage } from './pages/admin/AdminCoursesPage'
import { AdminBannersPage } from './pages/admin/AdminBannersPage'
import { AdminUsersPage } from './pages/admin/AdminUsersPage'
import { ReviewPage } from './pages/ReviewPage'
import { LeaderboardPage } from './pages/LeaderboardPage'
import { CertificatePage } from './pages/CertificatePage'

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
        <Route path="sertifikat/:code" element={<CertificatePage />} />
        <Route element={<RequireAuth><PanelLayout /></RequireAuth>}>
          <Route path="panel" element={<DashboardPage />} />
          <Route path="kalendar" element={<CalendarPage />} />
          <Route path="takrorlash" element={<ReviewPage />} />
          <Route path="reyting" element={<LeaderboardPage />} />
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
