import { useSyncExternalStore } from 'react'

/**
 * Yorug'/qorong'i rejim. Tanlov localStorage da (edu.theme); tanlanmagan bo'lsa tizim sozlamasi olinadi.
 * Birinchi chizishdan oldingi qiymatni index.html dagi kichik skript qo'yadi (oq «miltillash» bo'lmasin).
 */
export type Theme = 'light' | 'dark'
export const THEME_KEY = 'edu.theme'
const THEME_COLOR: Record<Theme, string> = { light: '#faf7fd', dark: '#120d1f' }

const media = () => window.matchMedia('(prefers-color-scheme: dark)')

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

/** Foydalanuvchi o'zi tanlamagan bo'lsa, tizim rejimi o'zgarganda sayt ham o'zgaradi */
function watchSystem() {
  if (watching || typeof window === 'undefined') return
  watching = true
  media().addEventListener('change', (e) => {
    if (!stored()) apply(e.matches ? 'dark' : 'light')
  })
  // Boshqa oynada tanlov o'zgarsa
  window.addEventListener('storage', (e) => {
    if (e.key === THEME_KEY) apply(stored() ?? (media().matches ? 'dark' : 'light'))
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
  watchSystem()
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
