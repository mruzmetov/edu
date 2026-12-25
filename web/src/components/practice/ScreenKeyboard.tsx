import { memo, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { isNewLetter } from '../../../../shared/alphabet'
import type { KeyCap, KeyRow } from '../../lib/practice/keyboards'
import { cx } from '../ui'

/**
 * Ekrandagi klaviatura: telefonda yozish uchun, kompyuterda tugma o'rnini ko'rsatish uchun.
 * desktop: tugmalar haqiqiy klaviaturadagidek joylashadi (qatorlar surilgan), alifboda yo'q tugmalar xira turadi.
 * extra: matnda uchraydigan, qatorlarda yo'q belgilar (tinish belgisi, raqam, tutuq belgisi).
 */
export const ScreenKeyboard = memo(function ScreenKeyboard({ rows, extra, highlight, desktop, onPress }: { rows: KeyRow[]; extra: string[]; highlight: string | null; desktop: boolean; onPress: (c: string, touch: boolean) => void }) {
  const { t } = useTranslation()
  const key = ({ char: c, muted, home }: KeyCap, style?: CSSProperties) => {
    const dim = muted && highlight !== c
    return (
      <button
        key={c}
        type="button"
        tabIndex={-1}
        style={style}
        aria-label={c === ' ' ? t('practice.space') : undefined}
        aria-hidden={dim || undefined}
        // Bosish pointerdown da olinadi: tez yozishda click kechikadi va fokusni o'g'irlaydi
        onPointerDown={(e) => {
          if (e.button !== 0) return
          e.preventDefault()
          onPress(c, true)
        }}
        // detail 0: sichqoncha yoki barmoq emas, yordamchi texnologiya bosgan. Barmoqdan keyingi click hisobga olinmaydi
        onClick={(e) => {
          if (e.detail === 0) onPress(c, false)
        }}
        className={cx(
          'relative grid h-11 min-w-0 touch-manipulation place-items-center rounded-lg border text-lg font-bold select-none sm:h-12 sm:rounded-xl',
          !desktop && (c === ' ' ? 'flex-[6]' : 'max-w-14 flex-1'),
          c === ' ' && 'text-xs font-semibold',
          highlight === c
            ? 'border-brand-500 bg-brand-500 text-white'
            : isNewLetter(c)
              ? 'border-sand-500/50 bg-sand-300/50 text-brand-700 active:bg-brand-100'
              : dim
                ? 'border-ink-100/6 bg-transparent font-medium text-ink-500/50'
                : 'border-ink-100/10 bg-ink-900 text-ink-100 active:bg-brand-100',
        )}
      >
        {c === ' ' ? t('practice.space') : c}
        {desktop && home && <span aria-hidden="true" className="absolute bottom-1.5 h-0.5 w-3 rounded-full bg-current opacity-60" />}
      </button>
    )
  }

  if (desktop) {
    // Ustun = tugmaning choragi: eng uzun qatorga moslanadi
    const columns = Math.max(...rows.map((r) => r.offset + r.caps.length * 4))
    return (
      <div className="mx-auto max-w-2xl space-y-1.5 rounded-2xl bg-ink-800 p-3">
        {rows.map((r, i) => (
          <div key={i} className="grid" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
            {r.caps.map((cap, j) => (
              <span key={cap.char} className="px-[3px]" style={{ gridColumn: `${r.offset + 1 + j * 4} / span 4` }}>
                {key(cap, { width: '100%' })}
              </span>
            ))}
          </div>
        ))}
        <div className="flex justify-center gap-1.5">
          {extra.map((char) => key({ char }, { width: '3rem' }))}
          {key({ char: ' ' }, { width: '50%' })}
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl space-y-1 rounded-2xl bg-ink-800 p-1.5 sm:space-y-1.5 sm:p-3">
      {rows.map((r, i) => (
        <div key={i} className="flex justify-center gap-[3px] sm:gap-1.5">
          {r.caps.map((cap) => key(cap))}
        </div>
      ))}
      <div className="flex justify-center gap-[3px] sm:gap-1.5">
        {extra.map((char) => key({ char }))}
        {key({ char: ' ' })}
      </div>
    </div>
  )
})
