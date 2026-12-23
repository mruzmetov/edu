import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import type { PublicUser } from '../../../../shared/types'
import { useAuth } from '../../lib/auth'

export function RequireAuth({ roles, children }: { roles?: PublicUser['role'][]; children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <div className="grid min-h-[50vh] place-items-center text-ink-500">…</div>
  if (!user) return <Navigate to="/kirish" replace state={{ from: location.pathname + location.search }} />
  if (roles && !roles.includes(user.role)) return <Navigate to="/panel" replace />
  return <>{children}</>
}
