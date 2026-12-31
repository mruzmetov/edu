import { useCallback, useEffect, useRef, useState, type SyntheticEvent } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ApiError, apiPost } from '../../lib/api'
import { useExamLock } from '../../lib/examLock'
import { MAX_EXITS, QUESTION_SEC, countExit, mustClose, testLimitSec, afterTimeout, goTo, leftOf, newRun, pick, type QuizRun } from '../../../../shared/quiz'
import { Icon } from '../icons/Icon'
import { Button, cx } from '../ui'
import type { XpInfo } from './XpToast'

export interface QuizQuestion {
  id: number
  prompt: string
  options: string[]
  /** Ko'rsatilgan variantlarning asl indekslari (javob shu bilan yuboriladi) */
  optionIds: number[]
}

export interface QuizResult {
  correct: number
  total: number
  percent: number
  passed: boolean
  gained: number
  /** Takrorlash navbatiga tushgan xato savollar soni (sinov rejimida kelmaydi) */
  reviewQueued?: number
  /** Faqat test topshirilgach keladi: yiqilganda qaysi savol xato ekani ko'rsatilmaydi */
  review: { id: number; ok: boolean; correct: number; explanation: string | null }[] | null
  /** Yiqilgandan keyin shu vaqtgacha qayta topshirib bo'lmaydi */
  retryAt: string | null
  xp: XpInfo
}

interface Props {
  labId: number
  questions: QuizQuestion[]
  rev: string
  passPercent: number
  passed: boolean
  bestScore: number | null
  /** Yiqilgandan keyingi kutish (soniya) va uning yozuvi */
  waitSec: number
  waitLabel: string
  onCooldown: (retryAt: string) => void
  onResult: (r: QuizResult) => void
  /** Savollar tahrirlangan: test qayta yuklanadi */
  onStale: () => void
  /** Test ketayotganda sahifaning boshqa o'tish tugmalari yashiriladi */
  onRunning: (running: boolean) => void
}

/** Variant harflari (o'zbek test an'anasi: A, B, D, E) */
const LETTERS = 'ABDEFGHIJKLMNOP'

const keyOf = (labId: number) => `edu.quiz.${labId}`
const exitsKey = (labId: number) => `edu.quiz.exits.${labId}`

function readRun(labId: number): QuizRun | null {
  try {
    const run = JSON.parse(sessionStorage.getItem(keyOf(labId)) ?? 'null') as QuizRun | null
    return run && Array.isArray(run.order) && run.order.length > 0 ? run : null
  } catch {
    return null
  }
}

function saveRun(labId: number, run: QuizRun | null) {
  try {
    if (run) sessionStorage.setItem(keyOf(labId), JSON.stringify(run))
    else sessionStorage.removeItem(keyOf(labId))
    if (run?.exits) localStorage.setItem(exitsKey(labId), JSON.stringify([run.startedAt, run.exits]))
  } catch {
    // Xotira yopiq bo'lsa test baribir ishlaydi, faqat sahifa yangilanganda javoblar qayta belgilanadi
  }
}

/** Oyna yopilib qayta ochilsa ham shu urinishdagi chiqishlar soni saqlanadi */
function savedExits(labId: number, startedAt: string): number {
  try {
    const [at, n] = JSON.parse(localStorage.getItem(exitsKey(labId)) ?? '[]') as [string?, number?]
    return at === startedAt && typeof n === 'number' ? n : 0
  } catch {
    return 0
  }
}

/** Qolgan vaqt halqasi */
function TimeRing({ sec, className }: { sec: number; className?: string }) {
  const { t } = useTranslation()
  const low = sec <= 10
  const R = 44
  const C = 2 * Math.PI * R
  return (
    <div className={cx('relative grid place-items-center', className)} role="timer" aria-label={t('learnUi.quiz.leftLabel', { count: sec })}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={R} fill="none" strokeWidth="8" className="stroke-ink-800" />
        <circle
          cx="50"
          cy="50"
          r={R}
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - Math.min(1, sec / QUESTION_SEC))}
          className={cx('transition-[stroke-dashoffset] duration-300 ease-linear', sec === 0 ? 'stroke-transparent' : low ? 'stroke-red-500' : 'stroke-brand-500')}
        />
      </svg>
      <span className={cx('absolute text-center font-extrabold tabular-nums', low ? 'text-red-700' : 'text-ink-100')} aria-hidden="true">
        <span className="block text-lg leading-none lg:text-3xl">{sec}</span>
        <span className="mt-1 hidden text-xs font-semibold text-ink-500 lg:block">{t('learnUi.quiz.seconds')}</span>
      </span>
    </div>
  )
}

/**
 * Dars testi: har oynada bitta savol, har savolga alohida vaqt. Oldingi savolga qaytib javobni uning qolgan vaqti
 * ichida o'zgartirsa bo'ladi. Test butun ekranda o'tadi, undan chiqishlar sanaladi (examLock). Umumiy muddatni server tekshiradi, sahifa yangilansa urinish joyidan davom etadi.
 */
export function QuizRunner({ labId, questions, rev, passPercent, passed, bestScore, waitSec, waitLabel, onCooldown, onResult, onStale, onRunning }: Props) {
  const { t } = useTranslation()
  const [run, setRun] = useState<QuizRun | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  // Vaqt tugagan yoki o'quvchi yakunlagan, lekin natija hali yuborilmagan (aloqa uzilgan): faqat qayta yuborish mumkin
  const [closed, setClosed] = useState(false)
  // Natijani yuborib bo'lmadi: qulf yechiladi, o'quvchi aloqani tiklab yoki qayta kirib yubora oladi
  const [failed, setFailed] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [result, setResult] = useState<QuizResult | null>(null)
  // Natijadan keyin savollar qayta aralashadi: ko'rib chiqish topshirilgan urinish bo'yicha ketadi
  const [done, setDone] = useState<{ run: QuizRun; questions: QuizQuestion[] } | null>(null)
  const [reviewAt, setReviewAt] = useState<number | null>(null)
  const headRef = useRef<HTMLHeadingElement>(null)

  // Javoblar tahlilida ham savollar orasida yuriladi: darsning o'z tugmalari ikkalasida yashiriladi
  const running = !!run || reviewAt !== null
  useEffect(() => {
    onRunning(running)
    return () => onRunning(false)
  }, [running, onRunning])

  const update = useCallback(
    (next: QuizRun | null) => {
      setRun(next)
      saveRun(labId, next)
      setNow(Date.now())
    },
    [labId],
  )

  const full = !!run && !failed
  const lock = useExamLock(full, () => {
    if (run && !closed) update(countExit(run))
  })

  /** resume: sahifa yangilanib, test o'zi davom etmoqda. Butun ekranni brauzer faqat tugma bosilganda ochadi */
  const begin = async (resume = false) => {
    setBusy(true)
    setErr(null)
    if (resume) lock.suspend()
    else await lock.enter()
    try {
      const s = await apiPost<{ startedAt: string; leftSec: number }>(`/labs/${labId}/test/start`, {})
      const saved = readRun(labId)
      const ids = questions.map((q) => q.id)
      // Shu urinishning saqlangan holati bo'lsa davom etadi, aks holda birinchi savoldan
      const same = saved && saved.startedAt === s.startedAt && saved.rev === rev && saved.order.length === ids.length && saved.order.every((id) => ids.includes(id))
      setResult(null)
      setDone(null)
      setReviewAt(null)
      setConfirm(false)
      setClosed(false)
      setFailed(false)
      update(same ? saved : { ...newRun(s.startedAt, rev, ids, s.leftSec, Date.now()), exits: savedExits(labId, s.startedAt) })
    } catch (e) {
      saveRun(labId, null)
      lock.release()
      if (e instanceof ApiError && e.code === 'test_cooldown' && typeof e.data.retryAt === 'string') onCooldown(e.data.retryAt)
      else setErr(t(e instanceof ApiError && e.status === 401 ? 'lab.sessionExpired' : 'learnUi.quiz.startFailed'))
    } finally {
      setBusy(false)
    }
  }

  // Sahifa yangilangan yoki boshqa bo'limdan qaytilgan: boshlangan test o'zi davom etadi (vaqt baribir o'tyapti)
  const resumed = useRef(false)
  useEffect(() => {
    if (resumed.current) return
    resumed.current = true
    if (readRun(labId)) void begin(true)
    // Faqat ochilganda bir marta
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const finish = async (final: QuizRun) => {
    setClosed(true)
    setConfirm(false)
    setBusy(true)
    setErr(null)
    try {
      // Javob savol id si va variantning asl indeksi bilan yuboriladi: aralashtirilgan tartib bahoga ta'sir qilmaydi
      const r = await apiPost<QuizResult>(`/labs/${labId}/test`, { answers: final.answers, rev: final.rev })
      setDone({ run: final, questions })
      setResult(r)
      update(null)
      onResult(r)
    } catch (e) {
      const code = e instanceof ApiError ? e.code : ''
      if (e instanceof ApiError && code === 'test_cooldown' && typeof e.data.retryAt === 'string') {
        update(null)
        onCooldown(e.data.retryAt)
      } else if (code === 'test_changed') {
        // Muallif savollarni shu orada tahrirlagan: eski javoblar baholanmaydi, test yangidan yuklanadi
        update(null)
        setErr(t('lab.testChanged'))
        onStale()
      } else if (code === 'test_expired' || code === 'test_not_started') {
        update(null)
        setErr(t('learnUi.quiz.expired'))
      } else {
        setFailed(true)
        setErr(t(e instanceof ApiError && e.status === 401 ? 'lab.sessionExpired' : 'lab.submitFailed'))
      }
    } finally {
      setBusy(false)
    }
  }

  // Vaqt: chorak soniyada bir tekshiriladi, hisob soat bo'yicha (orqa fondagi oynada ham adashmaydi)
  const finishRef = useRef(finish)
  useEffect(() => {
    finishRef.current = finish
  })
  useEffect(() => {
    if (!run || closed) return
    const hadTime = leftOf(run, run.order[run.index], run.enteredAt) > 0
    const timer = window.setInterval(() => {
      const at = Date.now()
      setNow(at)
      // Testdan ko'p chiqilgan: belgilangan javoblar bilan yakunlanadi
      if (mustClose(run)) {
        window.clearInterval(timer)
        void finishRef.current(goTo(run, run.index, at))
        return
      }
      // Vaqti tugagan savolga javobini ko'rish uchun qaytilgan bo'lsa, u yerdan haydab chiqarilmaydi
      if (!hadTime || leftOf(run, run.order[run.index], at) > 0) return
      const next = afterTimeout(run, at)
      if (next === null) {
        window.clearInterval(timer)
        void finishRef.current(goTo(run, run.index, at))
      } else update(goTo(run, next, at))
    }, 250)
    return () => window.clearInterval(timer)
  }, [run, closed, update])

  // Yangi savolda ekran o'quvchi savolni eshitadi va klaviatura shu yerdan davom etadi
  const index = run?.index ?? reviewAt
  const rootRef = useRef<HTMLDivElement>(null)
  const shellRef = useRef<HTMLDivElement>(null)
  const mounted = useRef(false)
  useEffect(() => {
    if (index !== null) headRef.current?.focus({ preventScroll: true })
    shellRef.current?.scrollTo(0, 0)
    // Sahifa pastga surilgan bo'lsa yangi savol yoki natija ekrandan tashqarida qolmaydi
    const top = rootRef.current?.getBoundingClientRect().top ?? 0
    if (mounted.current && (top < 0 || top > window.innerHeight * 0.6)) rootRef.current?.scrollIntoView({ block: 'start' })
    mounted.current = true
  }, [index, result, lock.away])

  const view = run ?? (done && reviewAt !== null ? { ...done.run, index: reviewAt } : null)
  const source = run ? questions : (done?.questions ?? questions)
  const q = view ? source.find((x) => x.id === view.order[view.index]) : undefined

  if (view && q) {
    const review = !run
    const total = view.order.length
    const rv = review ? result?.review?.find((r) => r.id === q.id) : undefined
    const sec = run ? Math.ceil(leftOf(run, q.id, now) / 1000) : 0
    const frozen = review || closed || sec === 0
    const answered = view.order.filter((id) => view.answers[id] !== undefined).length
    const jump = (i: number) => {
      setConfirm(false)
      if (run) update(goTo(run, i, Date.now()))
      else setReviewAt(i)
    }
    const last = view.index === total - 1
    const askFinish = () => (run && answered < total && !confirm ? setConfirm(true) : run && void finish(goTo(run, run.index, Date.now())))
    const body = (
      <div ref={rootRef} className={cx('scroll-mt-20 gap-8 lg:flex lg:items-start', full && 'mx-auto w-full max-w-6xl p-4 sm:p-6 lg:p-8')}>
        <aside className={cx('mb-5 flex items-center gap-4 rounded-2xl border border-ink-700 bg-ink-900 p-4 lg:mb-0 lg:shrink-0 lg:flex-col lg:items-stretch lg:p-5', full ? 'lg:sticky lg:top-8 lg:min-h-[calc(100dvh-4rem)] lg:w-72 lg:gap-7' : 'lg:w-56')}>
          {run && <TimeRing sec={sec} className="size-14 shrink-0 lg:mx-auto lg:mt-2 lg:size-40" />}
          <div className={cx('min-w-0 flex-1', full && 'lg:flex-none')}>
            <p className="mb-2 text-xs font-semibold text-ink-500 lg:text-center">{review ? t('learnUi.quiz.reviewTitle') : t('learnUi.lab.answered', { n: answered, total })}</p>
            <ol className="-m-1 flex max-h-24 flex-wrap gap-1.5 overflow-y-auto p-1 lg:max-h-[45dvh] lg:justify-center" aria-label={t('learnUi.lab.questions')}>
              {view.order.map((id, i) => {
                const ok = review ? result?.review?.find((r) => r.id === id)?.ok : undefined
                const picked = view.answers[id] !== undefined
                const here = i === view.index
                const out = !!run && leftOf(run, id, now) === 0
                return (
                  <li key={id}>
                    <button
                      type="button"
                      disabled={closed && !review}
                      onClick={() => jump(i)}
                      aria-current={here ? 'step' : undefined}
                      aria-label={`${t('lab.question', { n: i + 1 })}${picked ? `, ${t('learnUi.quiz.answeredMark')}` : ''}${out ? `, ${t('learnUi.quiz.timeOutMark')}` : ''}`}
                      className={cx(
                        'grid size-9 place-items-center rounded-lg border text-sm font-bold tabular-nums transition',
                        review
                          ? ok
                            ? 'border-transparent bg-emerald-500/15 text-emerald-800'
                            : 'border-transparent bg-red-500/10 text-red-700'
                          : here
                            ? 'border-brand-500 bg-brand-500 text-white'
                            : picked
                              ? 'border-brand-300 bg-brand-50 text-brand-700'
                              : out
                                ? 'border-red-500/30 bg-red-500/5 text-red-700'
                                : 'border-ink-700 bg-ink-900 text-ink-100 hover:bg-emerald-50',
                        review && here && 'ring-2 ring-brand-400 ring-offset-2 ring-offset-ink-900',
                      )}
                    >
                      {i + 1}
                    </button>
                  </li>
                )
              })}
            </ol>
          </div>
          {run ? (
            // Telefonda yakunlash tugmasi oxirgi savol ostida turadi
            <div className="mt-auto hidden lg:block">
              <Button variant="soft" block disabled={busy || closed} onClick={askFinish}>
                <Icon name="checkCircle" className="size-4" />
                {t('learnUi.quiz.finish')}
              </Button>
            </div>
          ) : (
            <Button variant="soft" size="sm" className="shrink-0" onClick={() => setReviewAt(null)}>
              {t('learnUi.quiz.closeReview')}
            </Button>
          )}
        </aside>

        <div className="min-w-0 flex-1">
          <fieldset className={cx(!full && 'rounded-3xl border bg-ink-900 p-5 shadow-card sm:p-6', full ? '' : rv ? (rv.ok ? 'border-emerald-500/40' : 'border-red-500/40') : 'border-ink-700')}>
            <legend className="sr-only">{q.prompt}</legend>
            <p className="text-heading font-serif text-xl font-bold sm:text-2xl">{t('lab.question', { n: view.index + 1 })}</p>
            <h2 ref={headRef} tabIndex={-1} className="mt-3 font-sans! text-base leading-relaxed font-medium break-words text-ink-100 focus:outline-none sm:text-lg">
              {q.prompt}
            </h2>
            {run && <p className="mt-3 text-sm font-medium text-ink-500">{t('learnUi.quiz.pickOne')}</p>}
            <div className="mt-4 space-y-3">
              {q.options.map((o, oi) => {
                const id = q.optionIds[oi]
                const picked = view.answers[q.id] === id
                const right = rv?.correct === id
                return (
                  <label
                    key={id}
                    className={cx(
                      'relative flex items-center gap-4 rounded-xl border px-4 py-3.5 text-[15px] leading-relaxed text-ink-100 transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-500',
                      frozen ? 'cursor-default' : 'cursor-pointer',
                      right
                        ? 'border-emerald-500/60 bg-emerald-500/10'
                        : picked
                          ? rv
                            ? 'border-red-500/40 bg-red-500/5'
                            : 'border-brand-500 bg-brand-50 font-medium'
                          : cx('border-ink-700', !frozen && 'hover:border-brand-300 hover:bg-ink-950'),
                    )}
                  >
                    <input
                      type="radio"
                      name={`q${q.id}`}
                      checked={picked}
                      disabled={frozen}
                      onChange={() => run && update(pick(run, id, Date.now()))}
                      className="sr-only"
                    />
                    <span aria-hidden="true" className={cx('grid size-7 shrink-0 place-items-center rounded-lg text-xs font-bold', picked && !rv ? 'bg-brand-500 text-white' : 'bg-ink-800 text-ink-300')}>
                      {LETTERS[oi] ?? oi + 1}
                    </span>
                    <span className="min-w-0 flex-1 break-words">{o}</span>
                    {right && <Icon name="checkCircle" className="size-4 shrink-0 text-emerald-700" />}
                  </label>
                )
              })}
            </div>
            {rv?.explanation && <p className="mt-4 rounded-2xl bg-ink-800 px-4 py-3 text-sm text-ink-300">{rv.explanation}</p>}
            {run && !closed && sec === 0 && (
              <p role="status" className="mt-4 flex items-center gap-2 text-sm text-ink-500">
                <Icon name="clock" className="size-4 shrink-0" />
                {t('learnUi.quiz.timeOut')}
              </p>
            )}
          </fieldset>

          {err && (
            <p role="alert" className="mt-4 rounded-2xl border border-red-500/25 bg-red-500/5 px-4 py-3 text-sm text-red-700">
              {err}
            </p>
          )}
          {confirm && run && (
            <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sand-500/40 bg-sand-300/30 px-4 py-3 text-sm text-ink-100">
              <span>{t('learnUi.quiz.unanswered', { count: total - answered })}</span>
              <span className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => setConfirm(false)}>
                  {t('learnUi.quiz.keepGoing')}
                </Button>
                <Button size="sm" onClick={askFinish}>
                  {t('learnUi.quiz.finishAnyway')}
                </Button>
              </span>
            </div>
          )}

          <div className="mt-5 flex items-center justify-between gap-3">
            {run && closed ? (
              <Button className="ml-auto" disabled={busy} onClick={() => void finish(run)}>
                {t(busy ? 'learnUi.quiz.checking' : 'learnUi.quiz.resend')}
              </Button>
            ) : (
              <>
                <Button variant="outline" disabled={view.index === 0} onClick={() => jump(view.index - 1)}>
                  <Icon name="chevronLeft" className="size-4" />
                  {t('learnUi.quiz.prev')}
                </Button>
                <span className="text-sm font-medium text-ink-300 tabular-nums">
                  {view.index + 1} / {total}
                </span>
                {!last ? (
                  <Button onClick={() => jump(view.index + 1)}>
                    {t('learnUi.quiz.next')}
                    <Icon name="chevronRight" className="size-4" />
                  </Button>
                ) : run ? (
                  <Button onClick={askFinish}>
                    <Icon name="checkCircle" className="size-4" />
                    {t('learnUi.quiz.finish')}
                  </Button>
                ) : (
                  <Button variant="soft" onClick={() => setReviewAt(null)}>
                    {t('learnUi.quiz.closeReview')}
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    )
    if (!full) return body
    const exits = run?.exits ?? 0
    const stop = (e: SyntheticEvent) => e.preventDefault()
    return createPortal(
      <div
        ref={shellRef}
        role="dialog"
        aria-modal="true"
        aria-label={t('learnUi.quiz.introTitle')}
        data-lenis-prevent
        className="fixed inset-0 z-[100] overflow-y-auto bg-ink-900 select-none"
        onCopy={stop}
        onCut={stop}
        onContextMenu={stop}
        onDragStart={stop}
      >
        {lock.away && !closed ? (
          // Savollar yashiriladi: boshqa oynadan turib ko'rib bo'lmaydi
          <div className="grid min-h-full place-items-center p-5">
            <div role="alert" className="w-full max-w-md text-center">
              <span className="mx-auto grid size-14 place-items-center rounded-full bg-sand-300/50 text-sand-700">
                <Icon name="lock" className="size-6" />
              </span>
              <h2 className="mt-4 text-xl font-bold text-ink-100">{t(exits > 0 ? 'learnUi.quiz.awayTitle' : 'learnUi.quiz.resumeTitle')}</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-300">{t('learnUi.quiz.awayText', { max: MAX_EXITS })}</p>
              {exits > 0 && <p className="mt-3 text-sm font-bold text-red-700 tabular-nums">{t('learnUi.quiz.exits', { n: exits, max: MAX_EXITS })}</p>}
              <Button size="lg" className="mt-6" autoFocus onClick={() => void lock.enter()}>
                {t('learnUi.quiz.backToTest')}
                <Icon name="arrowRight" className="size-4" />
              </Button>
            </div>
          </div>
        ) : (
          body
        )}
      </div>,
      document.body,
    )
  }

  // Boshlash va natija oynasi
  const limit = testLimitSec(questions.length)
  const facts = [
    { icon: 'clock', label: t('learnUi.quiz.duration'), value: `${Math.floor(limit / 60)}:${String(limit % 60).padStart(2, '0')}`, unit: t('learnUi.quiz.minutes') },
    { icon: 'refresh', label: t('learnUi.quiz.attemptsLeft'), value: t('learnUi.quiz.unlimited') },
    { icon: 'target', label: t('learnUi.lab.passMark'), value: `${passPercent} / 100` },
    { icon: 'help', label: t('learnUi.quiz.questionCount'), value: String(questions.length) },
    { icon: 'bolt', label: t('learnUi.quiz.perQuestion'), value: String(QUESTION_SEC), unit: t('learnUi.quiz.seconds') },
    { icon: 'star', label: t('learnUi.quiz.maxResult'), value: String(bestScore ?? 0) },
  ] as const
  return (
    <div ref={rootRef} className="scroll-mt-20 rounded-3xl border border-ink-700 bg-ink-900 p-5 shadow-card sm:p-8">
      {result ? (
        <div role="status" className="flex items-start gap-4">
          <span className={cx('grid size-12 shrink-0 place-items-center rounded-2xl', result.passed ? 'bg-emerald-500/15 text-emerald-800' : 'bg-red-500/10 text-red-700')}>
            <Icon name={result.passed ? 'award' : 'target'} className="size-6" />
          </span>
          <div>
            <p className={cx('text-lg font-bold', result.passed ? 'text-emerald-800' : 'text-red-700')}>
              {t('lab.result', { correct: result.correct, total: result.total, percent: result.percent })}
            </p>
            <p className="mt-1 text-sm text-ink-300">{result.passed ? t('lab.passed') : t('lab.failed', { pass: passPercent })}</p>
            {result.passed && (result.reviewQueued ?? 0) > 0 && (
              <p className="mt-2 text-sm text-ink-300">
                {t('lab.reviewQueued', { n: result.reviewQueued })}{' '}
                <Link to="/takrorlash" className="font-semibold text-brand-600 underline">
                  {t('sidebar.review')}
                </Link>
              </p>
            )}
            {done && mustClose(done.run) && <p className="mt-2 text-sm font-medium text-red-700">{t('learnUi.quiz.autoClosed', { max: MAX_EXITS })}</p>}
          </div>
        </div>
      ) : (
        <>
          <h2 className="text-xl font-extrabold text-ink-100">{t('learnUi.quiz.introTitle')}</h2>
          {passed && (
            <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-emerald-800">
              <Icon name="checkCircle" className="size-4 shrink-0" />
              {t('learnUi.quiz.alreadyPassed')}
              {bestScore !== null && ` ${t('learnUi.lab.bestScore')}: ${bestScore}%`}
            </p>
          )}
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-300">{t('learnUi.quiz.introText', { count: QUESTION_SEC })}</p>
          <p className="mt-3 flex max-w-2xl items-start gap-2.5 rounded-xl border border-sand-500/40 bg-sand-300/30 px-3.5 py-3 text-sm leading-relaxed text-ink-100">
            <Icon name="lock" className="mt-0.5 size-4 shrink-0 text-sand-700" />
            {t('learnUi.quiz.lockNote', { max: MAX_EXITS })}
          </p>
          <dl className="mt-5 grid grid-cols-2 gap-3 xl:grid-cols-3">
            {facts.map((f) => (
              <div key={f.icon} className="flex min-w-0 flex-col justify-between gap-4 rounded-2xl border border-ink-700 bg-ink-950 p-3.5 sm:p-4">
                <dt className="flex items-start justify-between gap-2 text-right text-xs leading-snug font-semibold text-ink-300 sm:text-sm">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-500 text-white">
                    <Icon name={f.icon} className="size-4.5" />
                  </span>
                  {f.label}
                </dt>
                <dd className={cx('text-heading font-bold tabular-nums', f.value.length > 9 ? 'text-base sm:text-xl' : 'text-2xl sm:text-3xl')}>
                  {f.value}
                  {'unit' in f && <span className="ml-1.5 text-sm font-medium text-ink-500">{f.unit}</span>}
                </dd>
              </div>
            ))}
          </dl>
        </>
      )}

      {err && (
        <p role="alert" className="mt-5 rounded-2xl border border-red-500/25 bg-red-500/5 px-4 py-3 text-sm text-red-700">
          {err}
        </p>
      )}
      {waitSec > 0 && (
        <p role="status" className="mt-5 flex items-center gap-2.5 rounded-2xl border border-ink-700 px-4 py-3 text-sm text-ink-300">
          <Icon name="clock" className="size-4 shrink-0 text-brand-600" />
          {t('lab.cooldown', { time: waitLabel })}
        </p>
      )}
      <div className="mt-6 flex flex-wrap gap-2.5">
        {result?.review && (
          <Button onClick={() => setReviewAt(0)}>
            <Icon name="list" className="size-4" />
            {t('learnUi.quiz.review')}
          </Button>
        )}
        <Button size={result ? 'md' : 'lg'} variant={result?.passed || (passed && !result) ? 'soft' : 'primary'} disabled={busy || waitSec > 0} onClick={() => void begin()}>
          {t(result || passed ? 'learnUi.quiz.again' : 'learnUi.quiz.start')}
          <Icon name="arrowRight" className="size-4" />
        </Button>
      </div>
    </div>
  )
}
