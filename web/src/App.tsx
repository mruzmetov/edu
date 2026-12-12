import { Outlet, Route, Routes } from 'react-router-dom'
import { Header } from './components/Header'
import { HomePage } from './pages/HomePage'
import { PlaceholderPage } from './pages/PlaceholderPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { LoginPage } from './pages/LoginPage'
import { DashboardPage } from './pages/DashboardPage'
import { RequireAuth } from './components/RequireAuth'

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
        <Route path="kurslar" element={<PlaceholderPage titleKey="nav.courses" />} />
        <Route path="attestatsiya" element={<PlaceholderPage titleKey="nav.attestation" />} />
        <Route path="qanday-ishlaydi" element={<PlaceholderPage titleKey="nav.howItWorks" />} />
        <Route path="oqituvchilar" element={<PlaceholderPage titleKey="nav.forTeachers" />} />
        <Route path="yordam" element={<PlaceholderPage titleKey="nav.help" />} />
        <Route path="kirish" element={<LoginPage />} />
        <Route path="panel" element={<RequireAuth><DashboardPage /></RequireAuth>} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
