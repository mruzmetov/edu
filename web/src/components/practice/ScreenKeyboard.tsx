import { memo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { isNewLetter } from '../../../../shared/alphabet'
import { cx } from '../ui'

/**
 * Ekrandagi klaviatura: telefonda yozish uchun, kompyuterda tugma o'rnini ko'rsatish uchun.
 * extra: matnda uchraydigan, qatorlarda yo'q belgilar (tinish belgisi, raqam, tutuq belgisi).
 */
export const ScreenKeyboard = memo(function ScreenKeyboard({ rows, extra, highlight, onPress }: { rows: string[][]; extra: string[]; highlight: string | null; onPress: (c: string) => void }) {
  const { t } = useTranslation()
  // Bosish pointerdown da olinadi (tez yozishda click kechikadi va fokusni o'g'irlaydi); click faqat yordamchi texnologiyalar uchun
  const byPointer = useRef(false)
  const key = (c: string, wide = false) => (
    <button
      key={c}
      type="button"
      tabIndex={-1}
      aria-label={c === ' ' ? t('practice.space') : undefined}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.preventDefault()
        byPointer.current = true
        onPress(c)
      }}
      onClick={() => {
        if (!byPointer.current) onPress(c)
        byPointer.current = false
      }}
      className={cx(
        'grid h-11 min-w-0 touch-manipulation place-items-center rounded-lg border text-lg font-bold select-none sm:h-12 sm:rounded-xl',
        wide ? 'flex-[6] text-xs font-semibold' : 'max-w-14 flex-1',
        highlight === c
          ? 'border-brand-500 bg-brand-500 text-white'
          : isNewLetter(c)
            ? 'border-sand-500/50 bg-sand-300/50 text-brand-700 active:bg-brand-100'
            : 'border-ink-100/10 bg-ink-900 text-ink-100 active:bg-brand-100',
      )}
    >
      {c === ' ' ? t('practice.space') : c}
    </button>
  )
  return (
    <div className="mx-auto max-w-2xl space-y-1 rounded-2xl bg-ink-800 p-1.5 sm:space-y-1.5 sm:p-3">
      {rows.map((r, i) => (
        <div key={i} className="flex justify-center gap-1 sm:gap-1.5">
          {r.map((c) => key(c))}
        </div>
      ))}
      <div className="flex justify-center gap-1 sm:gap-1.5">
        {extra.map((c) => key(c))}
        {key(' ', true)}
      </div>
    </div>
  )
})
