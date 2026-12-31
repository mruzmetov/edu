import Lenis from 'lenis'
import 'lenis/dist/lenis.css'

/**
 * Silliq skroll (Lenis): butun saytga bitta nusxa, SiteMotion komponenti ishga tushiradi va to'xtatadi.
 * Telefonda barmoq bilan aylantirish brauzerning o'ziniki bo'lib qoladi (Lenis faqat sichqoncha g'ildiragini silliqlaydi).
 */
let lenis: Lenis | null = null

/** Modal oyna yoki menyu ochiq: orqadagi sahifa aylanmasligi kerak, g'ildirak brauzerning o'ziga qoldiriladi */
const pageLocked = () => document.body.style.overflow === 'hidden' || !!document.querySelector('[aria-modal="true"]')

export function startSmoothScroll(): () => void {
  const instance = new Lenis({
    autoRaf: true,
    lerp: 0.12,
    anchors: true,
    // Chat, transkripsiya, sidebar kabi ichki ro'yxatlar o'zicha aylanadi
    allowNestedScroll: true,
    virtualScroll: () => !pageLocked(),
  })
  lenis = instance
  return () => {
    instance.destroy()
    if (lenis === instance) lenis = null
  }
}

/** Boshqa sahifaga o'tildi: tepadan boshlanadi (davom etayotgan silliq skroll ham to'xtaydi) */
export function jumpToTop() {
  if (lenis) lenis.scrollTo(0, { immediate: true, force: true })
  else window.scrollTo(0, 0)
}

/** "Orqaga" bosildi: joyni brauzer o'zi tiklaydi, faqat oldingi sahifadagi inersiya to'xtatiladi */
export function haltScroll() {
  lenis?.scrollTo(window.scrollY, { immediate: true, force: true })
}
