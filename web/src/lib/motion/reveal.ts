import { gsap } from 'gsap'

/**
 * Paydo bo'lish animatsiyalari (GSAP). Elementga belgi qo'yiladi, qolganini shu fayl bajaradi:
 *   data-reveal            ommaviy sahifa bloki: pastdan yumshoq ko'tariladi
 *   data-reveal="soft"     kabinet va admin: qisqa va kichik harakat
 *   data-reveal="line"     sarlavha qatori: overflow-hidden ota element ichidan chiqadi
 *   data-reveal="scale"    katta karta: biroz kattalashib chiqadi
 *   data-parallax="0.2"    sahifa tepasidagi bezak: skrolldan sekinroq siljiydi (faqat katta ekranda)
 *
 * API'dan keyin kelgan kontent ham o'zi topiladi (MutationObserver ekranga chizilishidan oldin ishlaydi, miltillash yo'q).
 * Animatsiya tugagach inline uslublar tozalanadi: hover, sticky va transition avvalgidek ishlaydi.
 */
const VARIANTS = {
  up: { from: { opacity: 0, y: 28 }, duration: 0.8, stagger: 0.08 },
  soft: { from: { opacity: 0, y: 14 }, duration: 0.45, stagger: 0.05 },
  line: { from: { yPercent: 115 }, duration: 1, stagger: 0.12 },
  scale: { from: { opacity: 0, y: 24, scale: 0.96 }, duration: 1, stagger: 0.08 },
} as const
type Variant = keyof typeof VARIANTS

/** Bir vaqtda ko'ringan elementlar ko'p bo'lsa ham oxirgisi shuncha soniyadan ortiq kutmaydi */
const MAX_STAGGER = 0.5
const CLEAR = 'opacity,transform,transition'

// Sekin qurilmada kadrlar kechiksa ham animatsiya o'z vaqtida tugaydi (GSAP odatda vaqtni cho'zadi, matn kech ko'rinardi)
gsap.ticker.lagSmoothing(0)

const variantOf = (el: HTMLElement): Variant => {
  const v = el.dataset.reveal
  return v === 'soft' || v === 'line' || v === 'scale' ? v : 'up'
}

export function startReveal(root: HTMLElement = document.body): () => void {
  if (!('IntersectionObserver' in window)) return () => {}
  const seen = new WeakSet<HTMLElement>()
  /** Kuzatilayotgan element -> animatsiya qilinadigan element ("line" uchun ota element kuzatiladi: o'zi kesilib turadi) */
  const waiting = new Map<Element, HTMLElement>()
  const parallax = new Set<HTMLElement>()
  const wide = window.matchMedia('(min-width: 1024px)')

  const show = (els: HTMLElement[]) => {
    for (const variant of Object.keys(VARIANTS) as Variant[]) {
      const group = els.filter((el) => variantOf(el) === variant)
      if (group.length === 0) continue
      const v = VARIANTS[variant]
      gsap.to(group, {
        opacity: 1,
        y: 0,
        yPercent: 0,
        scale: 1,
        duration: v.duration,
        ease: 'power3.out',
        stagger: Math.min(v.stagger, MAX_STAGGER / group.length),
        clearProps: CLEAR,
      })
    }
  }

  const io = new IntersectionObserver(
    (entries) => {
      const ready: HTMLElement[] = []
      for (const e of entries) {
        const el = waiting.get(e.target)
        if (!e.isIntersecting || !el) continue
        io.unobserve(e.target)
        waiting.delete(e.target)
        // Ekrandan tepada qolib ketgan blok kutmasdan ko'rinadi, animatsiya faqat ko'rinib turganlarga
        if (e.boundingClientRect.bottom < 0) gsap.set(el, { clearProps: CLEAR })
        else ready.push(el)
      }
      if (ready.length > 0) show(ready)
    },
    // Tepa chegara juda katta: sahifa birdan pastga sakrasa, o'tib ketilgan bloklar ham ko'rinadi
    { rootMargin: '100000px 0px -24px 0px' },
  )

  const add = (el: HTMLElement) => {
    if (seen.has(el)) return
    seen.add(el)
    if (el.dataset.parallax) parallax.add(el)
    if (el.dataset.reveal === undefined) return
    // Tailwind'ning transition klassi har kadrni sekinlashtirib yubormasligi uchun vaqtincha o'chiriladi.
    // will-change ataylab yo'q: xira (blur) fon ustida sekin kompyuterda kadr tezligini 48 dan 6 ga tushirgan edi
    gsap.set(el, { ...VARIANTS[variantOf(el)].from, transition: 'none' })
    const target = variantOf(el) === 'line' ? (el.parentElement ?? el) : el
    waiting.set(target, el)
    io.observe(target)
  }
  const scan = (node: ParentNode) => node.querySelectorAll<HTMLElement>('[data-reveal], [data-parallax]').forEach(add)

  const drift = () => {
    if (!wide.matches) return
    for (const el of parallax) {
      if (window.scrollY < window.innerHeight * 1.2) gsap.set(el, { y: window.scrollY * Number(el.dataset.parallax) })
    }
  }

  const mo = new MutationObserver((records) => {
    let removed = false
    for (const r of records) {
      removed ||= r.removedNodes.length > 0
      for (const n of r.addedNodes) {
        if (!(n instanceof HTMLElement)) continue
        if (n.matches('[data-reveal], [data-parallax]')) add(n)
        scan(n)
      }
    }
    if (!removed) return
    for (const [target] of waiting) {
      if (target.isConnected) continue
      io.unobserve(target)
      waiting.delete(target)
    }
    for (const el of parallax) if (!el.isConnected) parallax.delete(el)
  })

  /** Chop etishdan oldin va to'xtatilganda: hech narsa yashirin qolmaydi */
  const showAll = () => {
    const els = [...waiting.values()]
    io.disconnect()
    waiting.clear()
    if (els.length > 0) gsap.set(els, { clearProps: CLEAR })
  }

  scan(root)
  mo.observe(root, { childList: true, subtree: true })
  window.addEventListener('scroll', drift, { passive: true })
  window.addEventListener('beforeprint', showAll)

  return () => {
    mo.disconnect()
    window.removeEventListener('scroll', drift)
    window.removeEventListener('beforeprint', showAll)
    showAll()
    const active = [...root.querySelectorAll<HTMLElement>('[data-reveal], [data-parallax]')]
    gsap.killTweensOf(active)
    gsap.set(active, { clearProps: CLEAR })
  }
}
