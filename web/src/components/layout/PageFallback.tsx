import { Skeleton } from '../ui'

/** Alohida yuklanadigan sahifa kelguncha ko'rinadigan skelet */
export function PageFallback() {
  return (
    <div className="space-y-6 py-2" role="status" aria-busy="true">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-24" />
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-48" />
        <Skeleton className="h-48" />
      </div>
    </div>
  )
}
