import { memo, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { isNewLetter } from '../../../../shared/alphabet'
import type { KeyCap, KeyRow } from '../../lib/practice/keyboards'
import { cx } from '../ui'

/**
 * Ekrandagi klaviatura: telefonda yozish uchun, kompyuterda tugma o'rnini ko'rsatish uchun.
 * desktop: tugmalar haqiqiy klaviaturadagidek joylashadi (qatorlar surilgan), keraksizlari xira turadi.
 * extra: matnda uchraydigan, qatorlarda yo'q belgilar (telefonda tinish belgilari, o'rni har xil bo'lgan tutuq belgisi).
 * active: hozir bosiladigan tugma(lar); bosh harfda Shift bilan birga ikkita.
 */
export const ScreenKeyboard = memo(function ScreenKeyboard({ rows, extra, active, desktop, onPress, onErase }: { rows: KeyRow[]; extra: string[]; active: string[]; desktop: boolean; onPress: (c: string, touch: boolean) => void; onErase: () => void }) {
  const { t } = useTranslation()
  const key = ({ id, char: c, muted, home, mod }: KeyCap, style?: CSSProperties) => {
    const on = active.includes(id)
    const dim = muted && !on
    const look = cx(
      'relative grid h-11 min-w-0 place-items-center rounded-lg border text-lg font-bold select-none sm:h-12 sm:rounded-xl',
      !desktop && (c === ' ' ? 'flex-[6]' : 'max-w-14 flex-1'),
      c === ' ' && 'text-xs font-semibold',
      on
        ? 'border-brand-500 bg-brand-500 text-white'
        : isNewLetter(c)
          ? 'border-sand-500/50 bg-sand-300/50 text-brand-700 active:bg-brand-100'
          : dim || mod
            ? 'border-ink-100/6 bg-transparent font-medium text-ink-500/50'
            : 'border-ink-100/10 bg-ink-900 text-ink-100 active:bg-brand-100',
    )
    if (mod)
      return (
        <span key={id} aria-hidden="true" style={style} className={look}>
          {c}
        </span>
      )
    return (
      <button
        key={id}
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
        className={cx(look, 'touch-manipulation')}
      >
        {c === ' ' ? t('practice.space') : c}
        {desktop && home && <span aria-hidden="true" className="absolute bottom-1.5 h-0.5 w-3 rounded-full bg-current opacity-60" />}
      </button>
    )
  }
  const erasing = active.includes('Backspace')
  const eraseKey = (style?: CSSProperties) => (
    <button
      type="button"
      tabIndex={-1}
      style={style}
      aria-label={t('practice.erase')}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.preventDefault()
        onErase()
      }}
      onClick={(e) => {
        if (e.detail === 0) onErase()
      }}
      className={cx(
        'grid h-11 min-w-0 touch-manipulation place-items-center rounded-lg border text-lg font-bold select-none sm:h-12 sm:rounded-xl',
        !desktop && 'flex-[2]',
        erasing ? 'border-brand-500 bg-brand-500 text-white' : 'border-ink-100/10 bg-ink-900 text-ink-100 active:bg-brand-100',
      )}
    >
      ⌫
    </button>
  )
  const extraKeys = extra.map((char) => ({ id: char, char }))
  const space = { id: ' ', char: ' ' }

  if (desktop) {
    // Ustun = tugmaning choragi: eng uzun qatorga moslanadi
    const width = (r: KeyRow) => r.offset + r.caps.reduce((n, c) => n + (c.span ?? 4), 0)
    const columns = Math.max(...rows.map(width))
    return (
      <div className="mx-auto max-w-2xl space-y-1.5 rounded-2xl bg-ink-800 p-3">
        {rows.map((r, i) => {
          let at = r.offset + 1
          return (
            <div key={i} className="grid" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
              {r.caps.map((cap) => {
                const span = cap.span ?? 4
                const from = at
                at += span
                return (
                  <span key={cap.id} className="px-[3px]" style={{ gridColumn: `${from} / span ${span}` }}>
                    {key(cap, { width: '100%' })}
                  </span>
                )
              })}
            </div>
          )
        })}
        <div className="flex justify-center gap-1.5">
          {extraKeys.map((cap) => key(cap, { width: '3rem' }))}
          {key(space, { width: '50%' })}
          {eraseKey({ width: '5rem' })}
        </div>
      </div>
    )
  }

  const rowClass = 'flex justify-center gap-[3px] sm:gap-1.5'
  // Belgi ko'p bo'lsa probel qatoriga sig'maydi: alohida qatorga chiqadi
  const ownRow = extra.length > 3
  return (
    <div className="mx-auto max-w-2xl space-y-1 rounded-2xl bg-ink-800 p-1.5 sm:space-y-1.5 sm:p-3">
      {rows.map((r, i) => (
        <div key={i} className={rowClass}>
          {r.caps.map((cap) => key(cap))}
        </div>
      ))}
      {ownRow && <div className={rowClass}>{extraKeys.map((cap) => key(cap))}</div>}
      <div className={rowClass}>
        {!ownRow && extraKeys.map((cap) => key(cap))}
        {key(space)}
        {eraseKey()}
      </div>
    </div>
  )
})
