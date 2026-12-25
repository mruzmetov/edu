import { useSyncExternalStore } from 'react'

/** CSS media so'rovi holati (oyna o'lchami yoki qurilma o'zgarsa yangilanadi) */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      const m = window.matchMedia(query)
      m.addEventListener('change', notify)
      return () => m.removeEventListener('change', notify)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}
