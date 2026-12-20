import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { i18nReady } from './i18n'
import './index.css'
import { App } from './App'
import { AuthProvider } from './lib/auth'

// Saqlangan til lug'ati tayyor bo'lgach chiziladi (i18n/index.ts)
void i18nReady.then(() =>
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
