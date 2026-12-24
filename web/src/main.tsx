import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { i18nReady } from './i18n'
import './index.css'
import { App } from './App'
import { AuthProvider } from './lib/auth'
import { LEGACY_HOSTS, SITE_URL } from '../../shared/contact'

// Eski workers.dev manzili: sahifa asosiy domenga o'tkaziladi (qidiruvda nusxa chiqmaydi, sessiya bitta domenda qoladi)
const legacyHost = LEGACY_HOSTS.includes(window.location.hostname)
if (legacyHost) window.location.replace(SITE_URL + window.location.pathname + window.location.search + window.location.hash)

// Saqlangan til lug'ati tayyor bo'lgach chiziladi (i18n/index.ts)
if (!legacyHost) void i18nReady.then(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </StrictMode>,
  ),
)
