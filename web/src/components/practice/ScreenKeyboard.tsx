import { memo, useRef, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { isNewLetter } from '../../../../shared/alphabet'
import { isLetter } from '../../../../shared/practice'
import { HOME_KEYS } from '../../lib/practice/keyboards'
import { cx } from '../ui'

/** Haqiqiy klaviaturada qatorlar bir-biridan surilgan: A qatori 1/4, Z qatori 3/4 tugma o'ngda (ustun = 1/4 tugma) */
const STAGGER = [1, 2, 4]

/**
 * Ekrandagi klaviatura: telefonda yozish uchun, kompyuterda tugma o'rnini ko'rsatish uchun.
 * desktop: tugmalar haqiqiy klaviaturadagidek joylashadi, alifboda yo'q tugmalar xira turadi.
 * extra: matnda uchraydigan, qatorlarda yo'q belgilar (tinish belgisi, raqam, tutuq belgisi).
 */
export const ScreenKeyboard = memo(function ScreenKeyboard({ rows, extra, highlight, desktop, onPress }: { rows: string[][]; extra: string[]; highlight: string | null; desktop: boolean; onPress: (c: string) => void }) {
  const { t } = useTranslation()
  // Bosish pointerdown da olinadi (tez yozishda click kechikadi va fokusni o'g'irlaydi); click faqat yordamchi texnologiyalar uchun
  const byPointer = useRef(false)
  const key = (c: string, style?: CSSProperties) => {
    const muted = desktop && !isLetter(c) && c !== ' ' && c !== '.' && c !== ',' && highlight !== c && !extra.includes(c)
    return (
      <button
        key={c}
        type="button"
        tabIndex={-1}
        style={style}
        aria-label={c === ' ' ? t('practice.space') : undefined}
        aria-hidden={muted || undefined}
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
          'relative grid h-11 min-w-0 touch-manipulation place-items-center rounded-lg border text-lg font-bold select-none sm:h-12 sm:rounded-xl',
          !desktop && (c === ' ' ? 'flex-[6]' : 'max-w-14 flex-1'),
          c === ' ' && 'text-xs font-semibold',
          highlight === c
            ? 'border-brand-500 bg-brand-500 text-white'
            : isNewLetter(c)
              ? 'border-sand-500/50 bg-sand-300/50 text-brand-700 active:bg-brand-100'
              : muted
                ? 'border-ink-100/6 bg-transparent font-medium text-ink-500/50'
                : 'border-ink-100/10 bg-ink-900 text-ink-100 active:bg-brand-100',
        )}
      >
        {c === ' ' ? t('practice.space') : c}
        {desktop && HOME_KEYS.includes(c) && <span aria-hidden="true" className="absolute bottom-1.5 h-0.5 w-3 rounded-full bg-current opacity-60" />}
      </button>
    )
  }

  if (desktop)
    return (
      <div className="mx-auto max-w-2xl space-y-1.5 rounded-2xl bg-ink-800 p-3">
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-[repeat(52,minmax(0,1fr))]">
            {r.map((c, j) => (
              <span key={c} className="px-[3px]" style={{ gridColumn: `${STAGGER[i] + j * 4} / span 4` }}>
                {key(c, { width: '100%' })}
              </span>
            ))}
          </div>
        ))}
        <div className="flex justify-center gap-1.5">
          {extra.map((c) => key(c, { width: '3rem' }))}
          {key(' ', { width: '50%' })}
        </div>
      </div>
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
        {key(' ')}
      </div>
    </div>
  )
})
