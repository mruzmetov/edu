import { Suspense } from 'react'
import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { Header } from './components/layout/Header'
import { Footer } from './components/layout/Footer'
import { SkipLink } from './components/layout/SkipLink'
import { Seo } from './components/layout/Seo'
import { SiteMotion } from './components/layout/SiteMotion'
import { RequireAuth } from './components/layout/RequireAuth'
import { PanelLayout } from './components/layout/PanelLayout'
import { PageFallback } from './components/layout/PageFallback'
import { ChatWidget } from './components/chat/ChatWidget'
import { Container } from './components/ui'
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
import { ProfilePage } from './pages/panel/ProfilePage'
import { lazyPage } from './lib/lazyPage'

// Kam ishlatiladigan og'ir bo'limlar alohida yuklanadi: admin panel (faqat adminlar) va kalendar
const loadAdmin = () => import('./pages/admin')
const AdminLayout = lazyPage(loadAdmin, 'AdminLayout')
const TeacherLayout = lazyPage(loadAdmin, 'TeacherLayout')
const AdminLabsPage = lazyPage(loadAdmin, 'AdminLabsPage')
const AdminLabEditPage = lazyPage(loadAdmin, 'AdminLabEditPage')
const AdminCoursesPage = lazyPage(loadAdmin, 'AdminCoursesPage')
const AdminSubjectsPage = lazyPage(loadAdmin, 'AdminSubjectsPage')
const AdminBannersPage = lazyPage(loadAdmin, 'AdminBannersPage')
const AdminUsersPage = lazyPage(loadAdmin, 'AdminUsersPage')
const AdminChatsPage = lazyPage(loadAdmin, 'AdminChatsPage')
const AdminAnnouncementsPage = lazyPage(loadAdmin, 'AdminAnnouncementsPage')
const AdminCertificatesPage = lazyPage(loadAdmin, 'AdminCertificatesPage')
const CourseStudentsPage = lazyPage(loadAdmin, 'CourseStudentsPage')
const WeakLettersPage = lazyPage(() => import('./pages/learn/WeakLettersPage'), 'WeakLettersPage')
const CalendarPage = lazyPage(() => import('./pages/panel/CalendarPage'), 'CalendarPage')
const ReviewPage = lazyPage(() => import('./pages/panel/ReviewPage'), 'ReviewPage')
const LeaderboardPage = lazyPage(() => import('./pages/panel/LeaderboardPage'), 'LeaderboardPage')
// Sertifikat sahifasi (QR kod kutubxonasi bilan) ham alohida yuklanadi
// Huquqiy matnlar (ikki tilda) kam ochiladi: alohida yuklanadi
const loadLegal = () => import('./pages/public/LegalPage')
const TermsPage = lazyPage(loadLegal, 'TermsPage')
const PrivacyPage = lazyPage(loadLegal, 'PrivacyPage')
const CertificatePage = lazyPage(() => import('./pages/public/CertificatePage'), 'CertificatePage')

/** Umumiy sayt maketi: header, asosiy kontent va (ommaviy sahifalarda) footer */
function SiteLayout({ footer }: { footer: boolean }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <Header wide={!footer} />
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
      {/* Sarlavha va canonical: marshrutlardan oldin turadi (sahifaning o'z sarlavhasi undan keyin qo'yiladi) */}
      <Seo />
      <Routes>
        <Route element={<SiteLayout footer />}>
          <Route index element={<HomePage />} />
          <Route path="yonalishlar" element={<DirectionsPage />} />
          <Route path="kurslar" element={<CoursesPage />} />
          <Route path="kurslar/:slug" element={<CoursePage />} />
          <Route path="attestatsiya" element={<AttestationPage />} />
          <Route path="attestatsiya/:slug" element={<SubjectPage />} />
          <Route path="qanday-ishlaydi" element={<HowItWorksPage />} />
          <Route path="oqituvchilar" element={<TeachersPage />} />
          <Route path="yordam" element={<HelpPage />} />
          <Route path="kirish" element={<LoginPage />} />
          <Route path="shartlar" element={<Suspense fallback={<Container className="py-12"><PageFallback /></Container>}><TermsPage /></Suspense>} />
          <Route path="maxfiylik" element={<Suspense fallback={<Container className="py-12"><PageFallback /></Container>}><PrivacyPage /></Suspense>} />
          <Route
            path="sertifikat/:code"
            element={
              <Suspense fallback={<Container className="py-12"><PageFallback /></Container>}>
                <CertificatePage />
              </Suspense>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
        {/* Ish joyi: navbar va chapdagi yon panel (kabinetda menyu, darsda kurs tarkibi), footer yo'q */}
        <Route element={<SiteLayout footer={false} />}>
          <Route path="lab/:id" element={<RequireAuth><LabPage /></RequireAuth>} />
          <Route element={<RequireAuth><PanelLayout /></RequireAuth>}>
            <Route path="panel" element={<DashboardPage />} />
            <Route path="kalendar" element={<CalendarPage />} />
            <Route path="takrorlash" element={<ReviewPage />} />
            <Route path="reyting" element={<LeaderboardPage />} />
            <Route path="profil" element={<ProfilePage />} />
            <Route path="mashq/zaif-harflar" element={<WeakLettersPage />} />
            <Route path="admin" element={<RequireAuth roles={['admin']}><AdminLayout /></RequireAuth>}>
              <Route index element={<Navigate to="laboratoriyalar" replace />} />
              <Route path="laboratoriyalar" element={<AdminLabsPage />} />
              <Route path="laboratoriyalar/:id" element={<AdminLabEditPage />} />
              <Route path="kurslar" element={<AdminCoursesPage />} />
              <Route path="kurslar/:id/oquvchilar" element={<CourseStudentsPage />} />
              <Route path="fanlar" element={<AdminSubjectsPage />} />
              <Route path="bannerlar" element={<AdminBannersPage />} />
              <Route path="foydalanuvchilar" element={<AdminUsersPage />} />
              <Route path="chatlar" element={<AdminChatsPage />} />
              <Route path="elonlar" element={<AdminAnnouncementsPage />} />
              <Route path="sertifikatlar" element={<AdminCertificatesPage />} />
            </Route>
            {/* O'qituvchi studiyasi: o'sha kontent sahifalari, faqat o'z kurslari doirasida */}
            <Route path="oqituvchi" element={<RequireAuth roles={['teacher', 'admin']}><TeacherLayout /></RequireAuth>}>
              <Route index element={<Navigate to="kurslar" replace />} />
              <Route path="kurslar" element={<AdminCoursesPage />} />
              <Route path="kurslar/:id/oquvchilar" element={<CourseStudentsPage />} />
              <Route path="laboratoriyalar" element={<AdminLabsPage />} />
              <Route path="laboratoriyalar/:id" element={<AdminLabEditPage />} />
            </Route>
          </Route>
        </Route>
      </Routes>
      {/* Silliq skroll va paydo bo'lish animatsiyalari (data-reveal belgilari) */}
      <SiteMotion />
      {/* O'ng past burchakdagi doimiy chat: AI yordamchi va operator */}
      <ChatWidget />
    </>
  )
}
