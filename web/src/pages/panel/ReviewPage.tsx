import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { apiPost } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { formatDay } from '../../lib/learning'
import { PanelPageHeader } from '../../components/layout/PanelPageHeader'
import { Icon } from '../../components/icons/Icon'
import { Badge, Button, ButtonLink, Card, EmptyState, ErrorNote, ProgressBar, Skeleton, cx } from '../../components/ui'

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

/** Oraliqli takrorlash (Leitner): xato qilingan savollar bittadan, javobdan keyin darhol izoh bilan */
export function ReviewPage() {
  const { t, i18n } = useTranslation()
  const { data, error, reload } = useApi<ReviewData>(`/review?lang=${i18n.language}`)
  const [index, setIndex] = useState(0)
  const [choice, setChoice] = useState<number | null>(null)
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [score, setScore] = useState({ ok: 0, total: 0 })
  const [gained, setGained] = useState(0)
  const [busy, setBusy] = useState(false)

  const header = (
    <PanelPageHeader
      eyebrow={t('sidebar.review')}
      title={t('review.title')}
      subtitle={t('review.subtitle')}
      actions={
        data && (
          <>
            <Badge tone="brand">{t('review.due', { n: data.due })}</Badge>
            <Badge tone="neutral">{t('review.upcoming', { n: data.upcoming })}</Badge>
          </>
        )
      }
    />
  )

  if (!data) {
    return (
      <section className="space-y-6 px-5 py-8 lg:px-10">
        {header}
        {error ? <ErrorNote>{t('errors.unknown')}</ErrorNote> : <Skeleton className="h-80 max-w-2xl rounded-3xl" />}
      </section>
    )
  }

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
    setGained(0)
    reload()
  }

  return (
    <section className="space-y-6 px-5 py-8 lg:px-10">
      {header}

      {data.items.length === 0 ? (
        <Card className="max-w-2xl">
          <EmptyState
            icon="checkCircle"
            title={t('review.empty')}
            text={t('review.emptyHint')}
            action={
              <ButtonLink to="/panel" variant="soft">
                {t('sidebar.dashboard')}
                <Icon name="arrowRight" className="size-4" />
              </ButtonLink>
            }
          />
        </Card>
      ) : finished ? (
        <div role="status" className="bg-brand-gradient max-w-2xl rounded-3xl p-8 text-center text-white shadow-pop">
          <Icon name="award" className="mx-auto size-10 text-sand-300" />
          <p className="mt-3 text-2xl font-extrabold">{t('review.done', { ok: score.ok, total: score.total })}</p>
          {gained > 0 && <p className="mt-1 text-lg font-bold text-sand-300">{t('lab.xpGained', { n: gained })}</p>}
          <Button variant="light" className="mt-5" onClick={restart}>
            {t('review.again')}
          </Button>
        </div>
      ) : (
        item && (
          <div className="max-w-2xl space-y-4">
            <div className="flex items-center gap-3 text-xs font-semibold text-ink-500">
              <span className="tabular-nums">
                {index + 1} / {data.items.length}
              </span>
              <ProgressBar value={Math.round((index / data.items.length) * 100)} label={t('review.title')} className="flex-1" />
              <Badge tone="amber">{t('review.box', { n: item.box })}</Badge>
            </div>

            <Card className={cx(answer && (answer.correct ? 'border-emerald-500/40' : 'border-red-500/35'))}>
              <fieldset>
                <legend className="text-xs font-bold tracking-wide text-ink-500 uppercase">
                  <Link to={`/lab/${item.lab.id}`} className="hover:text-brand-600">
                    {t('review.fromLab', { title: item.lab.title })}
                  </Link>
                </legend>
                <p className="mt-2 text-lg font-semibold text-ink-100">{item.prompt}</p>
                <div className="mt-4 space-y-2">
                  {item.options.map((o, oi) => {
                    const isCorrect = answer?.correctIndex === oi
                    const isWrongPick = !!answer && !answer.correct && choice === oi
                    return (
                      <label
                        key={oi}
                        className={cx(
                          'flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 text-sm text-ink-100 transition',
                          isCorrect
                            ? 'border-emerald-500/60 bg-emerald-500/10'
                            : isWrongPick
                              ? 'border-red-500/50 bg-red-500/10'
                              : choice === oi
                                ? 'border-brand-400 bg-brand-50'
                                : 'border-ink-100/10 hover:border-ink-100/25',
                        )}
                      >
                        <input
                          type="radio"
                          name={`rq${item.questionId}`}
                          checked={choice === oi}
                          disabled={!!answer}
                          onChange={() => setChoice(oi)}
                          className="accent-brand-500"
                        />
                        <span className="flex-1">{o}</span>
                        {isCorrect && <Icon name="checkCircle" className="size-5 text-emerald-600" />}
                      </label>
                    )
                  })}
                </div>
              </fieldset>
              {answer && (
                <div role="status" className="mt-4 space-y-1 text-sm">
                  <p className={cx('font-bold', answer.correct ? 'text-emerald-700' : 'text-red-700')}>{answer.correct ? t('review.correct') : t('review.wrong')}</p>
                  {answer.explanation && <p className="text-ink-300">{answer.explanation}</p>}
                  <p className="text-ink-500">
                    {answer.mastered ? t('review.mastered') : answer.nextDay && t('review.nextOn', { date: formatDay(answer.nextDay, i18n.language) })}
                  </p>
                </div>
              )}
            </Card>

            {answer ? (
              <Button size="lg" onClick={next}>
                {index + 1 < data.items.length ? t('review.next') : t('review.finish')}
                <Icon name="arrowRight" className="size-4" />
              </Button>
            ) : (
              <Button size="lg" disabled={busy || choice === null} onClick={check}>
                {t('review.check')}
              </Button>
            )}
          </div>
        )
      )}
    </section>
  )
}
