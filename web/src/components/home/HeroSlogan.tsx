import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import './HeroSlogan.css'

/** Har bir ibora shu vaqt ko'rinib turadi (ms). */
const HOLD_MS = 3200
/** Iboralar shuncha marta aylanib, so'ng asosiy shiorda to'xtaydi. */
const CYCLES = 2

/**
 * Matnni so'z va harflarga bo'ladi. Har bir harf o'z kechikishi (--i) bilan
 * pastdan "niqob" ortidan chiqib keladi (split text reveal).
 */
function Letters({ text, offset = 0 }: { text: string; offset?: number }) {
  let n = offset
  return (
    <>
      {text.split(' ').map((word, w, words) => (
        <span key={w} className="hs-word">
          {[...word].map((ch, c) => (
            <span key={c} className="hs-char" style={{ '--i': n++ } as React.CSSProperties}>
              {ch}
            </span>
          ))}
          {w < words.length - 1 && ' '}
        </span>
      ))}
    </>
  )
}

function usePrefersReducedMotion() {
  const query = '(prefers-reduced-motion: reduce)'
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const on = () => setReduced(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return reduced
}

/**
 * Bosh sahifa shiori: "Sifatli. Qulay." harfma-harf paydo bo'ladi, uchinchi
 * qator esa motivatsion iboralar orasida almashadi va oxirida yana
 * "O'z sur'atingizda." da to'xtaydi. Ekran o'quvchilari uchun matn o'zgarmaydi.
 */
export function HeroSlogan() {
  const { t, i18n } = useTranslation()
  const reduced = usePrefersReducedMotion()
  const line1 = t('hero.line1')
  const line2 = t('hero.line2')
  const line3 = t('hero.line3')
  const phrases = useMemo(() => {
    const extra = t('hero.rotating', { returnObjects: true })
    return [line3, ...(Array.isArray(extra) ? (extra as string[]) : [])]
  }, [t, line3])

  const [step, setStep] = useState(0)
  const [hovered, setHovered] = useState(false)
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || !document.hidden)
  const total = phrases.length * CYCLES
  const done = step >= total
  const active = done ? 0 : step % phrases.length
  const previous = step === 0 ? -1 : (step - 1) % phrases.length

  // Til almashsa animatsiya boshidan boshlanadi.
  useEffect(() => setStep(0), [i18n.language])

  // Boshqa tabga o'tilganda aylanish to'xtab turadi.
  useEffect(() => {
    const on = () => setVisible(!document.hidden)
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [])

  useEffect(() => {
    if (reduced || done || hovered || !visible || phrases.length < 2) return
    const id = window.setTimeout(() => setStep((s) => s + 1), HOLD_MS)
    return () => window.clearTimeout(id)
  }, [step, reduced, done, hovered, visible, phrases.length])

  const base1 = 0
  const base2 = line1.length + 4
  const base3 = base2 + line2.length + 4

  return (
    <>
      <span className="sr-only">
        {line1} {line2} {line3}
      </span>
      <span
        aria-hidden="true"
        className="hs"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        <span className="hs-line hs-in">
          <Letters text={line1} offset={base1} />
        </span>
        <br />
        <span className="hs-line hs-in text-brand-600">
          <Letters text={line2} offset={base2} />
        </span>
        <br />
        <span className="hs-rotator">
          {phrases.map((p, i) => {
            const state = i === active ? 'hs-in' : i === previous && !reduced ? 'hs-out' : 'hs-idle'
            return (
              <span key={`${i18n.language}-${i}`} className={`hs-line ${state}`}>
                <Letters text={p} offset={step === 0 ? base3 : 0} />
              </span>
            )
          })}
        </span>
      </span>
    </>
  )
}
