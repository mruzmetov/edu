import { useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'
import { useMediaQuery } from '../../lib/useMediaQuery'
import { shouldJumpToTop } from '../../lib/motion/navigation'
import { startReveal } from '../../lib/motion/reveal'
import { haltScroll, jumpToTop, startSmoothScroll } from '../../lib/motion/scroll'

/**
 * Butun sayt harakati: silliq skroll (Lenis) va paydo bo'lish animatsiyalari (GSAP).
 * Qurilmada "harakatni kamaytirish" yoqilgan bo'lsa ikkalasi ham ishlamaydi, sahifa oddiy ko'rinadi.
 */
export function SiteMotion() {
  const { pathname } = useLocation()
  const type = useNavigationType()
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)')
  const from = useRef(pathname)

  useLayoutEffect(() => {
    if (reduced) return
    const stopScroll = startSmoothScroll()
    const stopReveal = startReveal()
    return () => {
      stopReveal()
      stopScroll()
    }
  }, [reduced])

  useLayoutEffect(() => {
    const prev = from.current
    from.current = pathname
    if (prev === pathname) return
    if (shouldJumpToTop(type, prev, pathname)) jumpToTop()
    else haltScroll()
  }, [pathname, type])

  return null
}
