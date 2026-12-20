import { createContext, useContext } from 'react'

/**
 * Kontent sahifalari (kurslar, laboratoriyalar) ikki joyda ishlaydi:
 * admin panelida (hamma kontent) va o'qituvchi studiyasida (faqat o'z kurslari).
 * Farq shu yerda: qaysi API va qaysi URL ishlatiladi.
 */
export interface ContentScope {
  /** API prefiksi: /admin yoki /teach */
  api: string
  /** Sahifalar URL prefiksi: /admin yoki /oqituvchi */
  base: string
  teacher: boolean
}

const ADMIN_SCOPE: ContentScope = { api: '/admin', base: '/admin', teacher: false }
export const TEACHER_SCOPE: ContentScope = { api: '/teach', base: '/oqituvchi', teacher: true }

const ScopeContext = createContext<ContentScope>(ADMIN_SCOPE)
export const ScopeProvider = ScopeContext.Provider
export const useScope = () => useContext(ScopeContext)
