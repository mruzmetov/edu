import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { PublicUser } from '../../../shared/types'
import { apiGet, apiPost, setUnauthorizedHandler } from './api'
import { markSessionExpired } from './returnTo'
import i18n, { chosenLocale, setLocale, type Locale } from '../i18n'

interface AuthState {
  user: PublicUser | null
  loading: boolean
  setUser: (u: PublicUser | null) => void
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    apiGet<{ user: PublicUser | null }>('/auth/me')
      .then((r) => setUser(r.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false))
  }, [])

  // Sessiya ish paytida tugasa (har qanday so'rov 401 qaytarsa): foydalanuvchi chiqariladi.
  // Yopiq sahifalarda RequireAuth uni kirish sahifasiga, kirgach esa shu sahifaga qaytaradi.
  const signedIn = useRef(false)
  signedIn.current = user !== null
  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (!signedIn.current) return
      signedIn.current = false
      markSessionExpired()
      setUser(null)
    })
    return () => setUnauthorizedHandler(null)
  }, [])

  // Til hisob bilan birga yuradi: bot eslatmalari saytda tanlangan tilda keladi.
  // Shu brauzerda til tanlangan bo'lsa u hisobga yoziladi; tanlanmagan bo'lsa sayt hisobdagi tilga o'tadi.
  const userId = user?.id ?? null
  const userLocale = user?.locale ?? null
  useEffect(() => {
    if (userId == null || userLocale == null) return
    const save = (lng: string) => {
      if (lng !== 'uz' && lng !== 'ru') return
      apiPost<{ locale: Locale }>('/auth/locale', { locale: lng })
        .then((r) => setUser((u) => (u && u.id === userId ? { ...u, locale: r.locale } : u)))
        .catch(() => {})
    }
    const chosen = chosenLocale()
    if (!chosen && userLocale !== i18n.language) void setLocale(userLocale).catch(() => {})
    else if (chosen && chosen !== userLocale) save(chosen)
    const onChange = (lng: string) => {
      if (lng !== userLocale) save(lng)
    }
    i18n.on('languageChanged', onChange)
    return () => i18n.off('languageChanged', onChange)
  }, [userId, userLocale])

  const logout = useCallback(async () => {
    await apiPost('/auth/logout').catch(() => {})
    setUser(null)
  }, [])

  const value = useMemo(() => ({ user, loading, setUser, logout }), [user, loading, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth AuthProvider ichida ishlatilishi kerak')
  return ctx
}
