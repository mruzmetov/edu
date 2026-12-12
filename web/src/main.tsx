import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, MemoryRouter } from 'react-router-dom'
import './i18n'
import './index.css'
import { App } from './App'
import { AuthProvider } from './lib/auth'

const DEMO = import.meta.env.VITE_DEMO === '1'
const Router = DEMO ? MemoryRouter : BrowserRouter

function DemoRibbon() {
  return (
    <div className="fixed inset-x-0 bottom-0 z-[60] bg-ink-100 px-4 py-2 text-center text-xs font-semibold text-white">
      Demo rejim: ma'lumotlar namunaviy, hech narsa saqlanmaydi. Kirish uchun istalgan 6 xonali kodni kiriting.
    </div>
  )
}

async function start() {
  if (DEMO) (await import('./demo/install')).installDemoApi()
  createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Router>
      <AuthProvider>
        <App />
        {DEMO && <DemoRibbon />}
      </AuthProvider>
    </Router>
  </StrictMode>,
)
}

void start()
