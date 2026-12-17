import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { apiPost } from '../lib/api'
import { useApi } from '../lib/useApi'
import { formatDay } from '../lib/learning'

interface ReviewItem {
  questionId: number
  prompt: string
  options: string[]
  box: number
  lab: { id: number; title: string }
}

interface ReviewData {
  due: number
  upcoming: number
  items: ReviewItem[]
}

interface Answer {
  correct: boolean
  correctIndex: number
  explanation: string | null
  mastered: boolean
  nextDay: string | null
  gained: number
}

/** Oraliqli takrorlash: xato qilingan savollar bittadan, javobdan keyin darhol izoh bilan */
export function ReviewPage() {
  const { t, i18n } = useTranslation()
  const { data, reload } = useApi<ReviewData>(`/review?lang=${i18n.language}`)
  const [index, setIndex] = useState(0)
  const [choice, setChoice] = useState<number | null>(null)
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [score, setScore] = useState({ ok: 0, total: 0 })
  const [gained, setGained] = useState(0)
  const [busy, setBusy] = useState(false)

  if (!data) return <div className="mx-5 mt-8 h-72 animate-pulse rounded-3xl bg-ink-900 lg:mx-10" />

  const item = data.items[index]
  const finished = data.items.length > 0 && index >= data.items.length

  const check = async () => {
    if (!item || choice === null) return
    setBusy(true)
    try {
      const r = await apiPost<Answer>(`/review/${item.questionId}`, { answer: choice })
      setAnswer(r)
      setScore((s) => ({ ok: s.ok + (r.correct ? 1 : 0), total: s.total + 1 }))
      if (r.gained) setGained((g) => g + r.gained)
    } finally {
      setBusy(false)
    }
  }

  const next = () => {
    setIndex((i) => i + 1)
    setChoice(null)
    setAnswer(null)
  }

  const restart = () => {
    setIndex(0)
    setChoice(null)
    setAnswer(null)
    setScore({ ok: 0, total: 0 })
    reload()
  }

  return (
    <section className="space-y-6 px-5 py-8 lg:px-10">
      <div>
        <h1 className="text-3xl font-extrabold text-ink-100 sm:text-4xl">{t('review.title')}</h1>
        <p className="mt-3 max-w-3xl text-sm text-ink-300">{t('review.subtitle')}</p>
        <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
          <span className="rounded-full bg-brand-500/15 px-3 py-1 text-brand-700">{t('review.due', { n: data.due })}</span>
          <span className="rounded-full bg-ink-100/5 px-3 py-1 text-ink-300">{t('review.upcoming', { n: data.upcoming })}</span>
        </div>
      </div>

      {data.items.length === 0 ? (
        <div className="max-w-2xl rounded-3xl border border-ink-100/10 bg-ink-900 p-8 text-center">
          <p className="text-xl font-bold text-ink-100">{t('review.empty')}</p>
          <p className="mt-2 text-sm text-ink-300">{t('review.emptyHint')}</p>
          <Link to="/panel" className="mt-5 inline-block rounded-full bg-brand-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-400">
            {t('sidebar.dashboard')}
          </Link>
        </div>
      ) : finished ? (
        <div role="status" className="max-w-2xl rounded-3xl bg-gradient-to-br from-lavender-300/60 to-rose-300/40 p-8 text-center">
          <p className="text-2xl font-extrabold text-ink-100">{t('review.done', { ok: score.ok, total: score.total })}</p>
          {gained > 0 && <p className="mt-2 text-lg font-bold text-brand-700">{t('lab.xpGained', { n: gained })}</p>}
          <button type="button" onClick={restart} className="mt-5 rounded-full bg-brand-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-400">
            {t('review.again')}
          </button>
        </div>
      ) : (
        item && (
          <div className="max-w-2xl">
            <div className="mb-3 flex items-center gap-3 text-xs font-semibold text-ink-500">
              <span>
                {index + 1} / {data.items.length}
              </span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-100/10">
                <div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${(index / data.items.length) * 100}%` }} />
              </div>
              <span className="rounded-full bg-sand-300/50 px-2 py-0.5 text-ink-300">{t('review.box', { n: item.box })}</span>
            </div>
            <fieldset
              className={`rounded-2xl border bg-ink-900 p-6 ${answer ? (answer.correct ? 'border-emerald-500/50' : 'border-red-500/40') : 'border-ink-100/10'}`}
            >
              <legend className="px-1 text-xs font-bold tracking-wide text-ink-500 uppercase">
                <Link to={`/lab/${item.lab.id}`} className="hover:text-brand-600">
                  {t('review.fromLab', { title: item.lab.title })}
                </Link>
              </legend>
              <p className="text-lg font-semibold text-ink-100">{item.prompt}</p>
              <div className="mt-4 space-y-2">
                {item.options.map((o, oi) => {
                  const isCorrect = answer?.correctIndex === oi
                  const isWrongPick = answer && !answer.correct && choice === oi
                  return (
                    <label
                      key={oi}
                      className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm text-ink-100 ${
                        isCorrect
                          ? 'border-emerald-500/60 bg-emerald-500/10'
                          : isWrongPick
                            ? 'border-red-500/50 bg-red-500/10'
                            : choice === oi
                              ? 'border-brand-400 bg-brand-500/10'
                              : 'border-ink-100/10 hover:border-ink-100/25'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`rq${item.questionId}`}
                        checked={choice === oi}
                        disabled={!!answer}
                        onChange={() => setChoice(oi)}
                        className="accent-brand-500"
                      />
                      {o}
                    </label>
                  )
                })}
              </div>
              {answer && (
                <div role="status" className="mt-4 space-y-1 text-sm">
                  <p className={`font-bold ${answer.correct ? 'text-emerald-700' : 'text-red-700'}`}>{answer.correct ? t('review.correct') : t('review.wrong')}</p>
                  {answer.explanation && <p className="text-ink-300">{answer.explanation}</p>}
                  <p className="text-ink-500">
                    {answer.mastered ? t('review.mastered') : answer.nextDay && t('review.nextOn', { date: formatDay(answer.nextDay, i18n.language) })}
                  </p>
                </div>
              )}
            </fieldset>
            <div className="mt-4">
              {answer ? (
                <button type="button" onClick={next} className="rounded-full bg-brand-500 px-6 py-3 text-sm font-bold text-white uppercase hover:bg-brand-400">
                  {index + 1 < data.items.length ? t('review.next') : t('review.finish')}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy || choice === null}
                  onClick={check}
                  className="rounded-full bg-brand-500 px-6 py-3 text-sm font-bold text-white uppercase hover:bg-brand-400 disabled:opacity-50"
                >
                  {t('review.check')}
                </button>
              )}
            </div>
          </div>
        )
      )}
    </section>
  )
}
