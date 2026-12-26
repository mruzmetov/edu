import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { PublicUser } from '../../../shared/types'
import { apiGet, apiPost, setUnauthorizedHandler } from './api'
import { markSessionExpired } from './returnTo'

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
