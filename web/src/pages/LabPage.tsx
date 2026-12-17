import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { apiPost } from '../lib/api'
import { useApi } from '../lib/useApi'
import type { Cue } from '../lib/transcript'
import { VideoWithTranscript } from '../components/VideoWithTranscript'

interface LabData {
  lab: {
    id: number
    title: string
    summary: string | null
    youtubeId: string | null
    transcript: Cue[]
    presentationUrl: string | null
    simulationUrl: string | null
    passPercent: number
    course: { slug: string; title: string } | null
    subject: { slug: string; name: string } | null
  }
  questions: { id: number; prompt: string; options: string[] }[]
  progress: { video: boolean; slides: boolean; test: boolean; bestScore: number | null }
}

interface XpInfo {
  level: number
  into: number
  next: number
  total: number
}

interface TestResult {
  correct: number
  total: number
  percent: number
  passed: boolean
  gained: number
  certificate: string | null
  reviewQueued: number
  review: { ok: boolean; correct?: number; explanation?: string | null }[]
  xp: XpInfo
}

type Tab = 'video' | 'slides' | 'test' | 'sim'

/** Google Slides "pub"/"edit" havolasini embed ko'rinishiga keltiradi */
function embedUrl(url: string) {
  const m = /docs\.google\.com\/presentation\/d\/([^/]+)/.exec(url)
  if (m && !url.includes('/embed')) return `https://docs.google.com/presentation/d/${m[1]}/embed?start=false&loop=false`
  return url
}

export function LabPage() {
  const { id } = useParams()
  const { t, i18n } = useTranslation()
  const { data, error, setData } = useApi<LabData>(`/labs/${id}?lang=${i18n.language}`)
  const [tab, setTab] = useState<Tab | null>(null)
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [result, setResult] = useState<TestResult | null>(null)
  const [toast, setToast] = useState<{ gained: number; xp: XpInfo } | null>(null)
  const [busy, setBusy] = useState(false)

  if (error) return <p className="mx-auto max-w-7xl px-5 py-20 text-ink-300">{t('lab.notFound')}</p>
  if (!data) return <div className="mx-auto mt-14 h-96 max-w-6xl animate-pulse rounded-3xl bg-ink-900" />

  const { lab, questions, progress } = data
  const tabs: Tab[] = [
    ...(lab.youtubeId ? (['video'] as const) : []),
    ...(lab.presentationUrl ? (['slides'] as const) : []),
    ...(questions.length ? (['test'] as const) : []),
    ...(lab.simulationUrl ? (['sim'] as const) : []),
  ]
  const current = tab ?? tabs[0] ?? 'test'
  const done: Record<Tab, boolean> = { video: progress.video, slides: progress.slides, test: progress.test, sim: false }

  const showToast = (gained: number, xp: XpInfo) => {
    if (gained <= 0) return
    setToast({ gained, xp })
    window.setTimeout(() => setToast(null), 4000)
  }

  const complete = async (part: 'video' | 'slides' | 'sim') => {
    try {
      const r = await apiPost<{ gained: number; xp: XpInfo }>(`/labs/${lab.id}/complete`, { part })
      if (part !== 'sim') setData({ ...data, progress: { ...progress, [part]: true } })
      showToast(r.gained, r.xp)
    } catch {
      /* tarmoq xatosi: keyingi urinishda qayta yuboriladi */
    }
  }

  const submitTest = async () => {
    setBusy(true)
    try {
      const r = await apiPost<TestResult>(`/labs/${lab.id}/test`, { answers: questions.map((_, i) => answers[i] ?? -1) })
      setResult(r)
      if (r.passed) setData({ ...data, progress: { ...progress, test: true, bestScore: Math.max(progress.bestScore ?? 0, r.percent) } })
      showToast(r.gained, r.xp)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="mx-auto max-w-6xl px-5 py-10">
      {!lab.course && lab.subject && (
        <Link to={`/attestatsiya/${lab.subject.slug}`} className="text-sm font-semibold text-brand-600 hover:underline">
          ← {lab.subject.name}
        </Link>
      )}
      {lab.course && (
        <Link to={`/kurslar/${lab.course.slug}`} className="text-sm font-semibold text-brand-600 hover:underline">
          ← {lab.course.title}
        </Link>
      )}
      <h1 className="mt-3 text-3xl font-extrabold text-ink-100 sm:text-4xl">{lab.title}</h1>
      {lab.summary && <p className="mt-3 max-w-3xl text-ink-300">{lab.summary}</p>}

      <div role="tablist" className="mt-8 flex gap-1 overflow-x-auto border-b border-ink-100/10">
        {tabs.map((k, i) => (
          <button
            key={k}
            role="tab"
            type="button"
            aria-selected={current === k}
            onClick={() => setTab(k)}
            className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold whitespace-nowrap ${
              current === k ? 'border-brand-500 text-ink-100' : 'border-transparent text-ink-300 hover:text-ink-100'
            }`}
          >
            <span className={`grid size-5 place-items-center rounded-full text-[10px] ${done[k] ? 'bg-emerald-500 text-white' : 'bg-ink-100/10'}`}>
              {done[k] ? '✓' : i + 1}
            </span>
            {t(`lab.tabs.${k}`)}
          </button>
        ))}
      </div>

      <div className="mt-6" role="tabpanel">
        {current === 'video' && lab.youtubeId && (
          <VideoWithTranscript videoId={lab.youtubeId} cues={lab.transcript} onWatched={() => !progress.video && complete('video')} />
        )}

        {current === 'slides' && lab.presentationUrl && (
          <div className="space-y-4">
            <iframe
              src={embedUrl(lab.presentationUrl)}
              title={t('lab.tabs.slides')}
              className="aspect-[16/10] w-full rounded-2xl border border-ink-100/10 bg-white"
              allowFullScreen
            />
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={progress.slides}
                onClick={() => complete('slides')}
                className="rounded-full bg-brand-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-400 disabled:bg-emerald-600/80"
              >
                {progress.slides ? `✓ ${t('lab.slidesDoneShort')}` : t('lab.slidesDone')}
              </button>
              <a href={lab.presentationUrl} target="_blank" rel="noreferrer" className="text-sm text-ink-300 hover:text-ink-100">
                {t('lab.openExternal')} ↗
              </a>
            </div>
          </div>
        )}

        {current === 'test' &&
          (questions.length === 0 ? (
            <p className="text-ink-500">{t('lab.noQuestions')}</p>
          ) : (
            <div className="max-w-3xl space-y-5">
              {questions.map((q, qi) => {
                const rv = result?.review[qi]
                return (
                  <fieldset
                    key={q.id}
                    className={`rounded-2xl border p-5 ${rv ? (rv.ok ? 'border-emerald-500/40' : 'border-red-500/40') : 'border-ink-100/10'} bg-ink-900`}
                  >
                    <legend className="px-1 text-xs font-bold tracking-wide text-ink-500 uppercase">{t('lab.question', { n: qi + 1 })}</legend>
                    <p className="font-semibold text-ink-100">{q.prompt}</p>
                    <div className="mt-3 space-y-2">
                      {q.options.map((o, oi) => {
                        const isCorrect = rv?.correct === oi
                        return (
                          <label
                            key={oi}
                            className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-2.5 text-sm ${
                              isCorrect
                                ? 'border-emerald-500/60 bg-emerald-500/10 text-ink-100'
                                : answers[qi] === oi
                                  ? 'border-brand-400 bg-brand-500/10 text-ink-100'
                                  : 'border-ink-100/10 text-ink-100 hover:border-ink-100/25'
                            }`}
                          >
                            <input
                              type="radio"
                              name={`q${qi}`}
                              checked={answers[qi] === oi}
                              disabled={!!result?.passed}
                              onChange={() => {
                                setAnswers({ ...answers, [qi]: oi })
                                if (result && !result.passed) setResult(null)
                              }}
                              className="accent-brand-500"
                            />
                            {o}
                          </label>
                        )
                      })}
                    </div>
                    {rv?.explanation && <p className="mt-3 text-sm text-ink-300">{rv.explanation}</p>}
                  </fieldset>
                )
              })}

              {result && (
                <div role="status" className={`rounded-2xl p-5 ${result.passed ? 'bg-emerald-500/10 text-emerald-800' : 'bg-red-500/10 text-red-700'}`}>
                  <p className="font-bold">{t('lab.result', { correct: result.correct, total: result.total, percent: result.percent })}</p>
                  <p className="mt-1 text-sm">{result.passed ? t('lab.passed') : t('lab.failed', { pass: lab.passPercent })}</p>
                  {result.passed && result.reviewQueued > 0 && (
                    <p className="mt-2 text-sm">
                      {t('lab.reviewQueued', { n: result.reviewQueued })}{' '}
                      <Link to="/takrorlash" className="font-semibold underline">
                        {t('sidebar.review')} →
                      </Link>
                    </p>
                  )}
                </div>
              )}
              {result?.certificate && (
                <div role="status" className="rounded-2xl bg-gradient-to-br from-lavender-300/60 to-rose-300/40 p-5">
                  <p className="font-bold text-ink-100">{t('lab.certificateEarned')}</p>
                  <Link
                    to={`/sertifikat/${result.certificate}`}
                    className="mt-3 inline-block rounded-full bg-brand-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-400"
                  >
                    {t('lab.viewCertificate')}
                  </Link>
                </div>
              )}
              {!result?.passed && (
                <button
                  type="button"
                  disabled={busy || Object.keys(answers).length < questions.length}
                  onClick={submitTest}
                  title={Object.keys(answers).length < questions.length ? t('lab.answerAll') : undefined}
                  className="rounded-full bg-brand-500 px-6 py-3 text-sm font-bold text-white uppercase hover:bg-brand-400 disabled:opacity-50"
                >
                  {t('lab.submit')}
                </button>
              )}
            </div>
          ))}

        {current === 'sim' && lab.simulationUrl && (
          <div className="space-y-4">
            <iframe
              src={lab.simulationUrl}
              title={t('lab.tabs.sim')}
              sandbox="allow-scripts allow-same-origin allow-forms"
              className="aspect-video w-full rounded-2xl border border-ink-100/10 bg-white"
            />
            <button type="button" onClick={() => complete('sim')} className="rounded-full bg-brand-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-400">
              {t('lab.simDone')}
            </button>
          </div>
        )}
      </div>

      {toast && (
        <div role="status" className="fixed right-5 bottom-5 z-50 rounded-2xl bg-brand-500 px-5 py-4 text-white shadow-2xl shadow-brand-500/30">
          <p className="text-2xl font-extrabold">{t('lab.xpGained', { n: toast.gained })}</p>
          <p className="text-sm opacity-90">
            {t('lab.level', { level: toast.xp.level })} · {toast.xp.into}/{toast.xp.next} XP
          </p>
        </div>
      )}
    </section>
  )
}
