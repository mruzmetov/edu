import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { addLetters, isScored, isTyping, stepUnits, type LetterStats, type Practice, type PracticeResult, type PracticeStep } from '../../../../shared/practice'
import { DEFAULT_LANGUAGE } from '../../../../shared/languages'
import { ApiError } from '../../lib/api'
import { PHONE_QUERY } from '../../lib/practice/keyboards'
import { useMediaQuery } from '../../lib/useMediaQuery'
import { Icon } from '../icons/Icon'
import { Button, ButtonLink, cx } from '../ui'
import { ChoiceStep, type StepResult } from './ChoiceStep'
import { MeetStep } from './MeetStep'
import { TypingStep } from './TypingStep'

export interface PracticeOutcome {
  accuracy: number
  wpm: number | null
  passed: boolean
  /** Shu mashq uchun berilgan XP (takrorda 0) */
  gained?: number
}

interface Props {
  practice: Practice
  rev: string
  /** O'tish bali; berilmasa (zaif harflar mashqi) o'tdi/o'tmadi ko'rsatilmaydi */
  passPercent?: number
  best?: number | null
  onSubmit: (r: PracticeResult) => Promise<PracticeOutcome>
  /** Mazmun shu orada o'zgargan (409): sahifa darsni qayta yuklaydi */
  onStale?: () => void
  next?: { to: string; title: string } | null
  /** Qayta mashq: berilmasa shu mashqning o'zi qaytadan boshlanadi */
  onAgain?: () => void
  autoStart?: boolean
}

/** Yulduzlar haqiqiy aniqlikdan: 97% dan uchta, 85% dan ikkita */
const starsOf = (accuracy: number) => (accuracy >= 97 ? 3 : accuracy >= 85 ? 2 : 1)

/** Taxminiy davomiyligi (daqiqa): sekin yozuvchi uchun 1 soniyada 1,5 belgi, har savolga 5 soniya */
const minutesOf = (p: Practice) => Math.max(1, Math.round(p.steps.reduce((s, x) => s + (isTyping(x.kind) ? stepUnits(x) / 1.5 : isScored(x.kind) ? x.items.length * 5 : x.items.length * 10), 0) / 60))

/** Mashqni boshidan oxirigacha olib boradi: bosqichlar, natijani bitta so'rov bilan saqlash va yakun */
export function PracticeRunner({ practice, rev, passPercent, best, onSubmit, onStale, next, onAgain, autoStart = false }: Props) {
  const { t } = useTranslation()
  const phone = useMediaQuery(PHONE_QUERY)
  // Bosh harflar mashqi faqat kompyuterda alohida: telefonda Shift yo'q, oddiy yozish mashqi bo'lib qoladi
  const titleOf = (s: PracticeStep) => (s.caps && s.kind === 'keys' && !phone ? t('practice.caps.title') : t(`practice.steps.${s.kind}.title`))
  const textOf = (s: PracticeStep) => (s.caps && !phone ? t(s.kind === 'keys' ? 'practice.caps.keys' : 'practice.caps.text') : t(`practice.steps.${s.kind}.text`))
  const [step, setStep] = useState(autoStart ? 0 : -1)
  const [round, setRound] = useState(0)
  const [phase, setPhase] = useState<'run' | 'saving' | 'failed' | 'done'>('run')
  const [outcome, setOutcome] = useState<PracticeOutcome | null>(null)
  const [error, setError] = useState<'net' | 'rejected'>('net')
  const [letters, setLetters] = useState<LetterStats>({})
  const results = useRef<StepResult[]>([])
  const startedAt = useRef(performance.now())
  const payload = useRef<PracticeResult | null>(null)

  const send = useCallback(async () => {
    if (!payload.current) return
    setPhase('saving')
    try {
      setOutcome(await onSubmit(payload.current))
      setPhase('done')
    } catch (e) {
      if (e instanceof ApiError && e.code === 'practice_changed' && onStale) return onStale()
      setError(e instanceof ApiError && e.code === 'practice_result_invalid' ? 'rejected' : 'net')
      setPhase('failed')
    }
  }, [onSubmit, onStale])

  const finishStep = useCallback(
    (r?: StepResult) => {
      if (r) results.current.push(r)
      if (step + 1 < practice.steps.length) return setStep(step + 1)
      const all = results.current.reduce<LetterStats>((m, x) => addLetters(m, x.letters), {})
      setLetters(all)
      payload.current = {
        rev,
        ok: results.current.map((x) => x.ok),
        typingSeconds: results.current.reduce((n, x) => n + x.typingMs, 0) / 1000,
        seconds: (performance.now() - startedAt.current) / 1000,
        letters: all,
      }
      void send()
    },
    [step, practice.steps.length, rev, send],
  )

  const start = () => {
    results.current = []
    payload.current = null
    startedAt.current = performance.now()
    setOutcome(null)
    setPhase('run')
    setRound((n) => n + 1)
    setStep(0)
  }

  if (step < 0)
    return (
      <div className="rounded-3xl border border-ink-100/8 bg-ink-900 p-6 shadow-card sm:p-8">
        <h2 className="text-xl font-extrabold text-ink-100">{t('practice.intro.title')}</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-300">
          {t('practice.intro.text', { count: minutesOf(practice) })} {passPercent !== undefined && t('practice.intro.pass', { pass: passPercent })}
        </p>
        {practice.alphabet !== DEFAULT_LANGUAGE && (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700">
            <Icon name="globe" className="size-3.5" />
            {t('practice.language')}: {t(`practice.languages.${practice.alphabet}`)}
          </p>
        )}
        <ol className="mt-5 space-y-2">
          {practice.steps.map((s, i) => (
            <li key={i} className="flex items-center gap-3 text-sm font-semibold text-ink-100">
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-brand-50 text-xs font-bold text-brand-700">{i + 1}</span>
              {titleOf(s)}
            </li>
          ))}
        </ol>
        {/* Faqat yozishdan iborat mashq (klaviatura kursi) telefonda o'n barmoqni o'rgatmaydi: oldindan aytiladi */}
        {phone && practice.steps.every((s) => isTyping(s.kind)) && (
          <p className="mt-5 flex items-start gap-2.5 rounded-2xl bg-sand-300/30 px-4 py-3 text-sm text-ink-100">
            <Icon name="keyboard" className="mt-0.5 size-4 shrink-0 text-sand-700" />
            {t('practice.intro.computer')}
          </p>
        )}
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <Button size="lg" onClick={start}>
            <Icon name="play" className="size-4" />
            {best == null ? t('practice.intro.start') : t('practice.again')}
          </Button>
          {best != null && <span className="text-sm text-ink-500">{t('practice.intro.best', { best })}</span>}
        </div>
      </div>
    )

  if (phase === 'done' && outcome) {
    const failed = passPercent !== undefined && !outcome.passed
    const stars = failed ? 0 : starsOf(outcome.accuracy)
    // Bitta mashqda harf kam uchraydi: bu yerda eng ko'p adashilganlari ko'rsatiladi, "zaif harf" xulosasi kabinetda
    const slips = Object.entries(letters)
      .filter(([, [ok, all]]) => ok < all)
      .sort((a, b) => b[1][1] - b[1][0] - (a[1][1] - a[1][0]))
      .slice(0, 4)
      .map(([l]) => l)
    return (
      <div className="rounded-3xl border border-ink-100/8 bg-ink-900 p-6 text-center shadow-card sm:p-8">
        <p role="img" aria-label={t('practice.result.stars', { count: stars })} className="flex justify-center gap-1.5">
          {[1, 2, 3].map((n) => (
            <Icon key={n} name="star" className={cx('size-9', n <= stars ? 'fill-sand-500 text-sand-500' : 'text-ink-700')} />
          ))}
        </p>
        <ResultTitle>{failed ? t('practice.result.notPassed', { pass: passPercent }) : t(`practice.result.stars${stars as 1 | 2 | 3}`)}</ResultTitle>
        {!!outcome.gained && (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3.5 py-1.5 text-sm font-bold text-brand-700">
            <Icon name="sparkle" className="size-4" />
            {t('lab.xpGained', { n: outcome.gained })}
          </p>
        )}
        <dl className="mt-5 flex flex-wrap justify-center gap-3">
          <Stat label={t('practice.result.accuracy')} value={`${outcome.accuracy}%`} />
          {outcome.wpm !== null && <Stat label={t('practice.speed')} value={outcome.wpm} />}
          {slips.length > 0 && <Stat label={t('practice.result.slips')} value={slips.map((l) => l.toUpperCase()).join(' ')} />}
        </dl>
        <p className="mt-4 text-sm text-ink-500">{t('practice.result.how')}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button variant={next && !failed ? 'outline' : 'primary'} onClick={onAgain ?? start}>
            {t('practice.again')}
          </Button>
          {next && !failed && (
            <ButtonLink to={next.to} title={next.title}>
              {t('practice.nextLesson')}
              <Icon name="arrowRight" className="size-4" />
            </ButtonLink>
          )}
        </div>
      </div>
    )
  }

  if (phase !== 'run')
    return (
      <div className="rounded-3xl border border-ink-100/8 bg-ink-900 p-6 text-center shadow-card sm:p-8" role={phase === 'failed' ? 'alert' : 'status'}>
        {phase === 'saving' ? (
          <p className="text-sm font-semibold text-ink-300">{t('practice.saving')}</p>
        ) : (
          <>
            <p className="font-bold text-ink-100">{t(error === 'net' ? 'practice.saveFailed' : 'practice.rejected')}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {error === 'net' && <Button onClick={() => void send()}>{t('practice.sendAgain')}</Button>}
              <Button variant="outline" onClick={onAgain ?? start}>
                {t('practice.again')}
              </Button>
            </div>
          </>
        )}
      </div>
    )

  const s = practice.steps[step]
  const key = `${round}-${step}`
  return (
    <StepSection key={key} label={titleOf(s)} takeFocus={!isTyping(s.kind)}>
      <div className="mb-5">
        {practice.steps.length > 1 && (
          <div className="mb-3 flex gap-1.5" aria-hidden="true">
            {practice.steps.map((_, i) => (
              <span key={i} className={cx('h-1.5 flex-1 rounded-full', i < step ? 'bg-emerald-500' : i === step ? 'bg-brand-500' : 'bg-ink-700')} />
            ))}
          </div>
        )}
        <h2 className="text-lg font-extrabold text-ink-100">
          {practice.steps.length > 1 && <span className="sr-only">{t('practice.stepOf', { n: step + 1, total: practice.steps.length })}: </span>}
          {titleOf(s)}
        </h2>
        <p className="mt-0.5 text-sm text-ink-500">{textOf(s)}</p>
      </div>
      {s.kind === 'meet' ? (
        <MeetStep lang={practice.alphabet} items={s.items} onDone={finishStep} />
      ) : s.kind === 'gap' || s.kind === 'spot' ? (
        <ChoiceStep kind={s.kind} items={s.items} onDone={finishStep} />
      ) : (
        <TypingStep lang={practice.alphabet} kind={s.kind} caps={s.caps} items={s.items} onDone={finishStep} />
      )}
    </StepSection>
  )
}

/**
 * Bosqich bloki. Oldingi bosqich uzunroq bo'lsa sahifa pastda qolib ketardi: yangi bosqich ekranga sig'masa yoki
 * yuqorida qolgan bo'lsa, uning boshiga o'tiladi (telefonda matn va klaviatura birga ko'rinadi). Fokus ham shu yerga
 * ko'chadi; yozish bosqichi fokusni o'z maydoniga oladi.
 */
function StepSection({ label, takeFocus, children }: { label: string; takeFocus: boolean; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (takeFocus) el.focus({ preventScroll: true })
    const { top, bottom } = el.getBoundingClientRect()
    if (top < 80 || bottom > window.innerHeight) el.scrollIntoView({ block: 'start' })
  }, [takeFocus])
  return (
    <section ref={ref} tabIndex={-1} aria-label={label} className="scroll-mt-20 outline-none">
      {children}
    </section>
  )
}

/** Natija chiqqanda fokus sarlavhaga o'tadi: klaviaturada yozib turgan odam va ekran o'quvchisi natijani o'tkazib yubormaydi */
function ResultTitle({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    ref.current?.focus({ preventScroll: true })
  }, [])
  return (
    <h2 ref={ref} tabIndex={-1} className="mt-4 text-xl font-extrabold text-ink-100 outline-none">
      {children}
    </h2>
  )
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="min-w-28 rounded-2xl bg-ink-800 px-4 py-3">
      <dt className="text-xs font-semibold text-ink-500">{label}</dt>
      <dd className="mt-1 text-2xl font-extrabold text-ink-100 tabular-nums">{value}</dd>
    </div>
  )
}
