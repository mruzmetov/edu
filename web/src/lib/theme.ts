import { useSyncExternalStore } from 'react'

/**
 * Yorug'/qorong'i rejim. Standart: yorug'. Qorong'i faqat foydalanuvchi almashtirgich bilan tanlasa (localStorage: edu.theme).
 * Birinchi chizishdan oldingi qiymatni index.html dagi kichik skript qo'yadi (oq «miltillash» bo'lmasin).
 */
export type Theme = 'light' | 'dark'
export const THEME_KEY = 'edu.theme'
const THEME_COLOR: Record<Theme, string> = { light: '#faf7fd', dark: '#120d1f' }

function stored(): Theme | null {
  try {
    const v = localStorage.getItem(THEME_KEY)
    return v === 'light' || v === 'dark' ? v : null
  } catch {
    return null
  }
}

export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

function apply(theme: Theme) {
  const root = document.documentElement
  root.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme])
  listeners.forEach((l) => l())
}

const listeners = new Set<() => void>()
let watching = false

/** Boshqa oynada rejim almashtirilsa, bu oyna ham ergashadi */
function watchOtherTabs() {
  if (watching || typeof window === 'undefined') return
  watching = true
  window.addEventListener('storage', (e) => {
    if (e.key === THEME_KEY) apply(stored() ?? 'light')
  })
}

export function setTheme(theme: Theme) {
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    /* maxfiy rejimda saqlanmasa ham, shu sahifada ishlaydi */
  }
  apply(theme)
}

export function useTheme(): [Theme, (t: Theme) => void] {
  watchOtherTabs()
  const theme = useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    currentTheme,
    () => 'light' as Theme,
  )
  return [theme, setTheme]
}
