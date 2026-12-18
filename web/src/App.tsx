import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { Header } from './components/layout/Header'
import { Footer } from './components/layout/Footer'
import { SkipLink } from './components/layout/SkipLink'
import { RequireAuth } from './components/layout/RequireAuth'
import { PanelLayout } from './components/layout/PanelLayout'
import { HomePage } from './pages/public/HomePage'
import { NotFoundPage } from './pages/public/NotFoundPage'
import { LoginPage } from './pages/public/LoginPage'
import { CoursesPage } from './pages/public/CoursesPage'
import { CoursePage } from './pages/public/CoursePage'
import { AttestationPage } from './pages/public/AttestationPage'
import { SubjectPage } from './pages/public/SubjectPage'
import { DirectionsPage } from './pages/public/DirectionsPage'
import { HowItWorksPage } from './pages/public/HowItWorksPage'
import { TeachersPage } from './pages/public/TeachersPage'
import { HelpPage } from './pages/public/HelpPage'
import { LabPage } from './pages/learn/LabPage'
import { DashboardPage } from './pages/panel/DashboardPage'
import { CalendarPage } from './pages/panel/CalendarPage'
import { AdminLayout } from './pages/admin/AdminLayout'
import { AdminSubjectsPage } from './pages/admin/AdminSubjectsPage'
import { AdminLabsPage } from './pages/admin/AdminLabsPage'
import { AdminLabEditPage } from './pages/admin/AdminLabEditPage'
import { AdminCoursesPage } from './pages/admin/AdminCoursesPage'
import { AdminBannersPage } from './pages/admin/AdminBannersPage'
import { AdminUsersPage } from './pages/admin/AdminUsersPage'

/** Umumiy sayt maketi: header, asosiy kontent va (ommaviy sahifalarda) footer */
function SiteLayout({ footer }: { footer: boolean }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <Header />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        <Outlet />
      </main>
      {footer && <Footer />}
    </div>
  )
}

/**
 * Marshrutlar. URL'lar shartnoma: ularni o'zgartirmang (docs/modernization/PROCESS.md, 2-qoida).
 */
export function App() {
  return (
    <>
      <SkipLink />
      <Routes>
        <Route element={<SiteLayout footer />}>
          <Route index element={<HomePage />} />
          <Route path="yonalishlar" element={<DirectionsPage />} />
          <Route path="kurslar" element={<CoursesPage />} />
          <Route path="kurslar/:slug" element={<CoursePage />} />
          <Route path="lab/:id" element={<RequireAuth><LabPage /></RequireAuth>} />
          <Route path="attestatsiya" element={<AttestationPage />} />
          <Route path="attestatsiya/:slug" element={<SubjectPage />} />
          <Route path="qanday-ishlaydi" element={<HowItWorksPage />} />
          <Route path="oqituvchilar" element={<TeachersPage />} />
          <Route path="yordam" element={<HelpPage />} />
          <Route path="kirish" element={<LoginPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
        <Route element={<SiteLayout footer={false} />}>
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
        </Route>
      </Routes>
    </>
  )
}
