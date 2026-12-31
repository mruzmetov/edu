import { useCallback, useEffect, useRef, useState } from 'react'

type KeyboardLock = { lock?: (keys?: string[]) => Promise<void>; unlock?: () => void }
const keyboard = () => (navigator as Navigator & { keyboard?: KeyboardLock }).keyboard

/** Brauzer ushlab qolishga ruxsat beradigan buyruqlar: yangilash, chop etish, saqlash, qidirish. Masshtab va Tab ishlayveradi */
export function isBlockedKey(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey'>): boolean {
  if (/^F([1-9]|1[0-2])$/.test(e.key)) return true
  if (e.altKey) return true
  return (e.ctrlKey || e.metaKey) && !['+', '-', '=', '0'].includes(e.key)
}

/**
 * Test paytidagi "chiqib bo'lmaydi" rejimi: butun ekran, tizim tugmalarini ushlash (brauzer qo'llasa), "orqaga" va yangilashni
 * to'xtatish. Brauzer sahifaga kompyuterni to'liq qulflashga ruxsat bermaydi, shuning uchun chiqish sezilib, onExit chaqiriladi:
 * boshqa oyna yoki dastur, butun ekrandan chiqish, sahifani yopish yoki yangilash. away: o'quvchi hali qaytmagan.
 */
export function useExamLock(active: boolean, onExit: () => void) {
  const [away, setAway] = useState(false)
  const awayRef = useRef(false)
  // Butun ekran faqat brauzer uni bergan bo'lsa talab qilinadi (iPhone Safari'da yo'q)
  const needFull = useRef(false)
  const settling = useRef(false)
  const exitRef = useRef(onExit)
  useEffect(() => {
    exitRef.current = onExit
  })

  const setBoth = useCallback((v: boolean) => {
    awayRef.current = v
    setAway(v)
  }, [])

  const check = useCallback(() => {
    if (awayRef.current || settling.current) return
    const inside = document.visibilityState === 'visible' && document.hasFocus() && (!needFull.current || !!document.fullscreenElement)
    if (inside) return
    setBoth(true)
    exitRef.current()
  }, [setBoth])

  /** Tugma bosilganda chaqiriladi (brauzer butun ekranni faqat shunda beradi). Testga kirish va qaytish uchun bitta yo'l */
  const enter = useCallback(async () => {
    settling.current = true
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
      needFull.current = true
    } catch {
      needFull.current = !!document.fullscreenElement
    }
    setBoth(false)
    // Esc, Alt+Tab, Windows tugmasi: Chrome va Edge butun ekranda ushlab beradi (Esc'ni bosib turib chiqsa bo'ladi)
    if (needFull.current) await keyboard()?.lock?.().catch(() => {})
    window.setTimeout(() => {
      settling.current = false
    }, 400)
  }, [setBoth])

  /** Sahifa yangilangan: test davom etadi, lekin savollar o'quvchi tugmani bosib qaytgunicha yashirin turadi */
  const suspend = useCallback(() => setBoth(true), [setBoth])

  const release = useCallback(() => {
    needFull.current = false
    keyboard()?.unlock?.()
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
  }, [])

  useEffect(() => {
    if (!active) return
    // Qisqa fokus yo'qotish (brauzer xabari) hisoblanmasligi uchun biroz kutib tekshiriladi
    let timer = 0
    const later = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(check, 250)
    }
    // Kirish payti tugagach holat yana bir tekshiriladi: shu orada chiqib ketgan bo'lsa ham seziladi
    const poll = window.setInterval(check, 1000)
    const leave = () => {
      if (awayRef.current) return
      setBoth(true)
      exitRef.current()
    }
    const unload = (e: BeforeUnloadEvent) => e.preventDefault()
    const keys = (e: KeyboardEvent) => {
      if (isBlockedKey(e)) e.preventDefault()
    }
    const back = () => window.history.pushState(window.history.state, '', window.location.href)
    back()
    // Sayt menyusi, chat va yon panelga test tugamaguncha klaviatura bilan ham o'tib bo'lmaydi
    const root = document.getElementById('root')
    if (root) root.inert = true
    window.addEventListener('blur', later)
    window.addEventListener('pagehide', leave)
    window.addEventListener('beforeunload', unload)
    window.addEventListener('popstate', back)
    window.addEventListener('keydown', keys, true)
    document.addEventListener('visibilitychange', check)
    document.addEventListener('fullscreenchange', check)
    return () => {
      window.clearTimeout(timer)
      window.clearInterval(poll)
      if (root) root.inert = false
      window.removeEventListener('blur', later)
      window.removeEventListener('pagehide', leave)
      window.removeEventListener('beforeunload', unload)
      window.removeEventListener('popstate', back)
      window.removeEventListener('keydown', keys, true)
      document.removeEventListener('visibilitychange', check)
      document.removeEventListener('fullscreenchange', check)
      setBoth(false)
      release()
    }
  }, [active, check, release, setBoth])

  return { away, enter, suspend, release }
}
