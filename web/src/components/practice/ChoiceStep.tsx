import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toOld } from '../../../../shared/alphabet'
import type { LetterStats } from '../../../../shared/practice'
import { gapChoice, shuffled, spotChoice, type Choice, type GapChoice } from '../../lib/practice/engine'
import { cx } from '../ui'

/** To'g'ri javobdan keyin keyingi savolgacha: javobni ko'rib ulgurish uchun */
const NEXT_MS = 900

export interface StepResult {
  ok: number
  letters: LetterStats
  typingMs: number
}

/** Tushgan harf (gap) va xatoni topish (spot). Baholash birinchi tanlovdan, lekin to'g'risini topguncha davom etadi */
export function ChoiceStep({ kind, items, onDone }: { kind: 'gap' | 'spot'; items: string[]; onDone: (r: StepResult) => void }) {
  const { t } = useTranslation()
  const [questions] = useState<Choice[]>(() => shuffled(items).map((i) => (kind === 'gap' ? gapChoice(i) : spotChoice(i))))
  const [at, setAt] = useState(0)
  const [tried, setTried] = useState<number[]>([])
  const [solved, setSolved] = useState(false)
  const score = useRef<StepResult>({ ok: 0, letters: {}, typingMs: 0 })
  const timer = useRef<number | null>(null)
  const box = useRef<HTMLDivElement>(null)
  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current)
    },
    [],
  )
  // Yangi savolda fokus variantlarga qaytadi: klaviatura va ekran o'quvchisi bilan ishlaganda joy yo'qolmaydi
  useEffect(() => {
    if (at > 0) box.current?.focus({ preventScroll: true })
  }, [at])

  const q = questions[at]
  const choose = (i: number) => {
    if (solved || tried.includes(i)) return
    const right = q.options[i].right
    if (tried.length === 0) {
      if (right) score.current.ok++
      for (const l of q.letters) {
        const s = (score.current.letters[l] ??= [0, 0])
        s[1]++
        if (right) s[0]++
      }
    }
    setTried([...tried, i])
    if (!right) return
    setSolved(true)
    timer.current = window.setTimeout(() => {
      if (at + 1 >= questions.length) return onDone(score.current)
      setAt(at + 1)
      setTried([])
      setSolved(false)
    }, NEXT_MS)
  }

  const gap = kind === 'gap' ? (q as GapChoice) : null
  const missed = tried.length > 0 && !solved
  return (
    <div ref={box} tabIndex={-1} role="group" aria-label={t('practice.questionOf', { n: at + 1, total: questions.length })} className="outline-none">
      {gap && (
        <div className="text-center">
          <p className="text-sm text-ink-500">
            {t('practice.oldSpelling')}: <b className="text-ink-300">{toOld(q.answer)}</b>
          </p>
          <p className="mt-3 text-4xl font-extrabold tracking-wide break-words text-ink-100 sm:text-5xl">
            {gap.before}
            <span className={cx('mx-1 inline-block min-w-10 border-b-4 text-center', solved ? 'border-emerald-500 text-emerald-700' : 'border-brand-400')}>
              {solved ? q.options.find((o) => o.right)!.text : <span className="sr-only">{t('practice.gap.blank')}</span>}
              {!solved && '\u00A0'}
            </span>
            {gap.after}
          </p>
        </div>
      )}
      <div className={cx('mt-6 flex flex-wrap justify-center', gap ? 'gap-3' : 'gap-2')}>
        {q.options.map((o, i) => {
          const picked = tried.includes(i)
          return (
            <button
              key={`${at}-${i}`}
              type="button"
              onClick={() => choose(i)}
              aria-disabled={solved || picked || undefined}
              className={cx(
                'rounded-2xl border font-bold transition',
                gap ? 'grid size-16 place-items-center text-3xl' : 'min-h-11 px-3.5 py-2 text-xl',
                picked && o.right
                  ? 'border-emerald-500 bg-emerald-500/12 text-emerald-800'
                  : picked
                    ? 'border-red-500/50 bg-red-500/8 text-red-700'
                    : 'border-ink-100/12 bg-ink-900 text-ink-100 hover:border-brand-400 hover:bg-brand-50',
              )}
            >
              {o.text}
            </button>
          )
        })}
      </div>
      <p role="status" className={cx('mt-4 min-h-6 text-center text-sm font-semibold', solved ? 'text-emerald-700' : 'text-red-700')}>
        {solved ? t('practice.right', { answer: q.answer }) : missed ? t('practice.tryAgain') : ''}
      </p>
      <p className="mt-1 text-center text-sm text-ink-500 tabular-nums" aria-hidden="true">
        {at + 1} / {questions.length}
      </p>
    </div>
  )
}
