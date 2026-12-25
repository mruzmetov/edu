import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { toOld } from '../../../../shared/alphabet'
import { LANGUAGES, isLetterOf, type LanguageId } from '../../../../shared/languages'
import { charFromKey, liveWpm, newTyping, pressKey, shuffled, toLines, wantedChar } from '../../lib/practice/engine'
import { baseChar, codeOf, desktopRows, fingerOf, keyLabel, layoutLabel, layoutsFor, phoneRows, rememberBlind, rememberLayout, savedBlind, savedLayout, shiftedCodeOf } from '../../lib/practice/keyboards'
import { useMediaQuery } from '../../lib/useMediaQuery'
import { Select, Toggle, cx } from '../ui'
import type { StepResult } from './ChoiceStep'
import { ScreenKeyboard } from './ScreenKeyboard'

/**
 * Yozish: tugmalar (keys), matn (text) va eskidan yangiga (convert).
 * Xato bosilsa kursor turadi va kerakli tugma ko'rsatiladi. Bosishlar shu blok fokusda bo'lganda olinadi:
 * chat yoki boshqa maydonga yozilgan matn mashqqa tushmaydi.
 */
export function TypingStep({ lang, kind, items, onDone }: { lang: LanguageId; kind: 'keys' | 'text' | 'convert'; items: string[]; onDone: (r: StepResult) => void }) {
  const { t } = useTranslation()
  const phone = useMediaQuery('(max-width: 640px), (pointer: coarse)')
  const [layout, setLayout] = useState(() => savedLayout(lang))
  const layouts = layoutsFor(lang)
  // Qaramasdan yozish: kompyuterda klaviatura rasmi yashiriladi, tugma va barmoq faqat xatodan keyin matn bilan aytiladi
  const [blindChoice, setBlind] = useState(savedBlind)
  const blind = blindChoice && !phone
  // So'zlar har urinishda boshqa tartibda; matn va tugma mashqlari muallif tartibida
  const [shown] = useState(() => (kind === 'convert' ? shuffled(items) : items))
  const lines = useMemo(() => toLines(shown), [shown])
  const [state, setState] = useState(newTyping)
  const live = useRef(state)
  const finished = useRef(false)
  const box = useRef<HTMLDivElement>(null)
  const [focused, setFocused] = useState(true)

  useEffect(() => {
    box.current?.focus({ preventScroll: true })
  }, [])

  const press = useCallback(
    (char: string, touch = false) => {
      if (finished.current) return
      const next = pressKey(lines, live.current, char, performance.now())
      live.current = next
      setState(next)
      if (next.done) {
        finished.current = true
        const finish = () => onDone({ ok: next.ok, letters: next.letters, typingMs: next.activeMs })
        if (!touch) return finish()
        // Ekran klaviaturasida: barmoq hali ko'tarilmagan. Bosqich darrov almashsa, ko'tarilgandagi click yangi
        // bosqichning tugmasiga tushib, nohaq xato yozardi. Shuning uchun avval barmoq ko'tarilishi kutiladi
        const release = new AbortController()
        const lifted = () => {
          release.abort()
          window.setTimeout(finish, 60)
        }
        for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, lifted, { signal: release.signal })
      }
    },
    [lines, onDone],
  )

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    // Brauzer va tizim buyruqlari (Ctrl+R va h.k.) ishlayveradi; AltGr bilan yoziladigan harflar olinadi
    if (((e.ctrlKey || e.altKey) && !e.getModifierState('AltGraph')) || e.metaKey || e.nativeEvent.isComposing) return
    if ((e.target as HTMLElement).closest('select')) return
    const char = charFromKey(e, layout, wantedChar(lines, live.current))
    if (!char) return
    e.preventDefault()
    if (!e.repeat) press(char)
  }

  const want = wantedChar(lines, state) ?? null
  const missed = state.misses > 0
  const hinting = kind === 'keys' || missed
  const rows = useMemo(() => (phone ? phoneRows(lang) : desktopRows(layout)), [phone, lang, layout])
  const extra = useMemo(() => {
    const have = new Set([...rows.flatMap((r) => r.caps.map((c) => c.char)), ' '])
    return [...new Set(lines.flat())].filter((c) => !have.has(c))
  }, [lines, rows])

  const line = Math.min(state.line, shown.length - 1)
  // Ko'rinishda bosh harf saqlanadi, solishtirishda katta-kichik farq qilmaydi
  const chars = [...shown[line]]
  const accuracy = state.typed ? Math.round((state.ok / state.typed) * 100) : null
  const wpm = liveWpm(state)

  let hint = ''
  if (want && missed) hint = want === ' ' ? t('practice.needSpace') : t('practice.needLetter', { letter: want })
  // Kompyuterda qaysi barmoq bosishi ham aytiladi: tugma mashqida oldindan, boshqa bosqichlarda xatodan keyin.
  // Klaviaturada o'zi yozilmagan bo'lishi mumkin bo'lgan harfda (yangi harflar, kirill) lotincha tugma nomi ham aytiladi
  if (want && want !== ' ' && !phone && (missed || (kind === 'keys' && !blind))) {
    const code = codeOf(layout, want)
    const withShift = shiftedCodeOf(layout, want)
    if (withShift) hint = t('practice.shiftHint', { letter: want, key: keyLabel(withShift) })
    else if (code) {
      const finger = t(`practice.fingers.${fingerOf(code)}`)
      hint = isLetterOf(lang, want) && baseChar(code) !== want && want !== 'ʼ' ? t('practice.keyHint', { letter: want, key: keyLabel(code), finger }) : t('practice.fingerHint', { letter: want, finger })
    }
  }

  return (
    <div>
      <div
        ref={box}
        role="group"
        tabIndex={0}
        aria-label={t('practice.typingArea')}
        onKeyDown={onKeyDown}
        onFocus={() => setFocused(true)}
        onBlur={(e) => setFocused(e.currentTarget.contains(e.relatedTarget as Node | null))}
        className="rounded-3xl outline-none focus-visible:ring-4 focus-visible:ring-brand-500/20"
      >
        <div className="rounded-3xl border border-ink-100/8 bg-ink-900 px-4 py-6 text-center shadow-card sm:px-6">
          {kind === 'convert' && (
            <p className="mb-3 text-sm text-ink-500">
              {t('practice.convert.write')} <b className="ml-1 text-2xl text-ink-100">{toOld(shown[line])}</b>
            </p>
          )}
          <p lang={LANGUAGES[lang].tag} className={cx('leading-relaxed font-bold break-words whitespace-pre-wrap', kind === 'text' ? 'text-xl sm:text-2xl' : 'text-2xl tracking-wide sm:text-3xl')}>
            {/* Ekran o'quvchisi qatorni bo'laklab emas, butun holda o'qiydi */}
            <span className="sr-only">{kind === 'convert' ? toOld(shown[line]) : shown[line]}</span>
            <span aria-hidden="true">
              <span className="text-emerald-700">{chars.slice(0, state.pos).join('')}</span>
              {!state.done && (
                <span className={cx('rounded px-0.5', missed ? 'bg-red-500/15 text-red-700' : 'bg-brand-100 text-brand-700')}>
                  {chars[state.pos] === ' ' || (kind === 'convert' && !missed) ? '\u00A0' : chars[state.pos]}
                </span>
              )}
              <span className="text-ink-500">
                {chars
                  .slice(state.pos + 1)
                  .map((c) => (kind === 'convert' && c !== ' ' ? '·' : c))
                  .join('')}
              </span>
            </span>
          </p>
          {kind === 'text' && shown[line + 1] && (
            <p lang={LANGUAGES[lang].tag} className="mt-2 text-sm text-ink-500" aria-hidden="true">
              {shown[line + 1]}
            </p>
          )}
          <p role="status" className={cx('mt-3 min-h-6 text-sm font-semibold', missed ? 'text-red-700' : 'text-ink-300')}>
            {!focused && !phone ? t('practice.clickToType') : hint}
          </p>
        </div>

        {!blind && (
          <div className="mt-4">
            <ScreenKeyboard rows={rows} extra={extra} highlight={hinting ? want : null} desktop={!phone} onPress={press} />
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-ink-500">
        <span>
          {t('practice.accuracy')} <b className="text-ink-100 tabular-nums">{accuracy === null ? '–' : `${accuracy}%`}</b>
        </span>
        <span>
          {t('practice.speed')} <b className="text-ink-100 tabular-nums">{wpm ?? '–'}</b>
        </span>
        <span className="tabular-nums">
          {line + 1} / {shown.length}
        </span>
        {!phone && layouts.length > 1 && (
          <label className="ml-auto flex items-center gap-2">
            {t('practice.layout')}
            <Select
              value={layout.id}
              onChange={(e) => {
                const next = layouts.find((l) => l.id === e.target.value) ?? layouts[0]
                setLayout(next)
                rememberLayout(next)
                box.current?.focus({ preventScroll: true })
              }}
              className="w-auto"
            >
              {layouts.map((l) => (
                <option key={l.id} value={l.id}>
                  {layoutLabel(l)}
                  {l.approximate && ` (${t('practice.approximate')})`}
                </option>
              ))}
            </Select>
          </label>
        )}
      </div>
      {!phone && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-ink-500">
          <Toggle
            checked={blindChoice}
            onChange={(on) => {
              setBlind(on)
              rememberBlind(on)
              box.current?.focus({ preventScroll: true })
            }}
            label={t('practice.blind')}
          />
          {layout.lang === 'uz-new' && <p>{t('practice.layoutNote')}</p>}
        </div>
      )}
    </div>
  )
}
