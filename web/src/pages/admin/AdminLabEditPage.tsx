import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { apiGet, apiPost, apiPut, apiDelete } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { isoToLocalInput, localInputToIso } from '../../lib/dates'
import { Button, Field, Input, Select, Textarea, Toggle, errorMessage } from './ui'
import { LuExternalLink, LuPlus } from 'react-icons/lu'

interface Question {
  prompt_uz: string
  options: string[]
  correct_index: number
  explanation: string
}

const emptyQuestion = (): Question => ({ prompt_uz: '', options: ['', ''], correct_index: 0, explanation: '' })

export function AdminLabEditPage() {
  const { id } = useParams()
  const isNew = id === 'yangi'
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { data: courses } = useApi<{ data: { id: number; title_uz: string }[] }>('/admin/courses')
  const { data: subjects } = useApi<{ data: { id: number; name_uz: string }[] }>('/admin/subjects')

  const [form, setForm] = useState({
    title_uz: '',
    title_ru: '',
    summary_uz: '',
    course_id: '',
    subject_id: '',
    youtube: '',
    presentation_url: '',
    simulation_url: '',
    pass_percent: 70,
    sort_order: 0,
    due_at: '',
    is_published: false,
  })
  const [transcriptText, setTranscriptText] = useState('')
  const [existingCues, setExistingCues] = useState(0)
  const [questions, setQuestions] = useState<Question[]>([])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    if (isNew) return
    apiGet<{ lab: Record<string, unknown> & { transcript: unknown[] }; questions: (Question & { explanation: string | null })[] }>(`/admin/labs/${id}`).then((r) => {
      const l = r.lab
      setForm({
        title_uz: String(l.title_uz ?? ''),
        title_ru: String(l.title_ru ?? ''),
        summary_uz: String(l.summary_uz ?? ''),
        course_id: l.course_id ? String(l.course_id) : '',
        subject_id: l.subject_id ? String(l.subject_id) : '',
        youtube: l.youtube_id ? `https://youtu.be/${l.youtube_id}` : '',
        presentation_url: String(l.presentation_url ?? ''),
        simulation_url: String(l.simulation_url ?? ''),
        pass_percent: Number(l.pass_percent ?? 70),
        sort_order: Number(l.sort_order ?? 0),
        due_at: isoToLocalInput(l.due_at as string | null),
        is_published: !!l.is_published,
      })
      setExistingCues(l.transcript.length)
      setQuestions(r.questions.map((q) => ({ prompt_uz: q.prompt_uz, options: q.options, correct_index: q.correct_index, explanation: q.explanation ?? '' })))
    })
  }, [id, isNew])

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }))
  const setQ = (i: number, patch: Partial<Question>) => setQuestions((qs) => qs.map((q, j) => (j === i ? { ...q, ...patch } : q)))

  async function save(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    const body = { ...form, due_at: localInputToIso(form.due_at), course_id: form.course_id ? Number(form.course_id) : null, subject_id: form.subject_id ? Number(form.subject_id) : null, transcript_text: transcriptText || undefined, questions }
    try {
      if (isNew) {
        const r = await apiPost<{ data: { id: number } }>('/admin/labs', body)
        navigate(`/admin/laboratoriyalar/${r.data.id}`, { replace: true })
      } else {
        await apiPut(`/admin/labs/${id}`, body)
      }
      if (transcriptText) setExistingCues(-1)
      setTranscriptText('')
      setMsg({ ok: true, text: t('admin.saved') })
    } catch (err) {
      setMsg({ ok: false, text: errorMessage(err) })
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!window.confirm(t('admin.confirmDelete'))) return
    await apiDelete(`/admin/labs/${id}`)
    navigate('/admin/laboratoriyalar')
  }

  return (
    <form onSubmit={save} className="grid gap-8 lg:grid-cols-[1fr_1fr]">
      <div className="space-y-5">
        <h2 className="text-xl font-bold text-ink-100">{isNew ? t('admin.new') : t('admin.edit')}</h2>
        <Field label={t('admin.fields.titleUz')}>
          <Input required value={form.title_uz} onChange={(e) => set('title_uz', e.target.value)} />
        </Field>
        <Field label={t('admin.fields.titleRu')}>
          <Input value={form.title_ru} onChange={(e) => set('title_ru', e.target.value)} />
        </Field>
        <Field label={t('admin.fields.summaryUz')}>
          <Textarea rows={2} value={form.summary_uz} onChange={(e) => set('summary_uz', e.target.value)} />
        </Field>
        <Field label={t('admin.fields.course')}>
          <Select value={form.course_id} onChange={(e) => set('course_id', e.target.value)}>
            <option value="">{t('admin.fields.noCourse')}</option>
            {courses?.data.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title_uz}
              </option>
            ))}
          </Select>
        </Field>

        <Field label={t('admin.fields.subject')}>
          <Select value={form.subject_id} onChange={(e) => set('subject_id', e.target.value)}>
            <option value="">{t('admin.fields.noSubject')}</option>
            {subjects?.data.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name_uz}
              </option>
            ))}
          </Select>
        </Field>

        <div className="rounded-2xl border border-ink-100/10 p-4">
          <p className="mb-3 text-sm font-bold text-ink-100">1 · {t('lab.tabs.video')}</p>
          <div className="space-y-4">
            <Field label={t('admin.fields.youtube')}>
              <Input value={form.youtube} onChange={(e) => set('youtube', e.target.value)} placeholder="https://youtu.be/..." />
            </Field>
            <Field
              label={t('admin.fields.transcript')}
              hint={
                <>
                  {t('admin.fields.transcriptHint')}
                  {existingCues > 0 && <> {t('admin.fields.transcriptKeep', { n: existingCues })}</>}
                </>
              }
            >
              <input
                type="file"
                accept=".vtt,.srt,text/vtt"
                className="mb-2 block text-xs text-ink-300 file:mr-3 file:rounded-full file:border-0 file:bg-ink-100/10 file:px-3 file:py-1.5 file:text-ink-100"
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  if (f) setTranscriptText(await f.text())
                }}
              />
              <Textarea rows={5} value={transcriptText} onChange={(e) => setTranscriptText(e.target.value)} placeholder={'WEBVTT\n\n00:00:00.000 --> 00:00:04.000\n...'} className="font-mono text-xs" />
            </Field>
          </div>
        </div>

        <div className="rounded-2xl border border-ink-100/10 p-4">
          <p className="mb-3 text-sm font-bold text-ink-100">2 · {t('lab.tabs.slides')}</p>
          <Field label={t('admin.fields.presentation')}>
            <Input value={form.presentation_url} onChange={(e) => set('presentation_url', e.target.value)} placeholder="https://docs.google.com/presentation/d/.../embed" />
          </Field>
        </div>

        <div className="rounded-2xl border border-ink-100/10 p-4">
          <p className="mb-3 text-sm font-bold text-ink-100">4 · {t('lab.tabs.sim')}</p>
          <Field label={t('admin.fields.simulation')}>
            <Input value={form.simulation_url} onChange={(e) => set('simulation_url', e.target.value)} placeholder="https://phet.colorado.edu/sims/html/..." />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Field label={t('admin.fields.passPercent')}>
            <Input type="number" min={1} max={100} value={form.pass_percent} onChange={(e) => set('pass_percent', Number(e.target.value))} />
          </Field>
          <Field label={t('admin.fields.sortOrder')}>
            <Input type="number" value={form.sort_order} onChange={(e) => set('sort_order', Number(e.target.value))} />
          </Field>
        </div>
        <Field label={t('admin.fields.dueAt')}>
          <Input type="datetime-local" value={form.due_at} onChange={(e) => set('due_at', e.target.value)} />
        </Field>
        <Toggle checked={form.is_published} onChange={(v) => set('is_published', v)} label={t('admin.fields.isPublished')} />
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-ink-100">3 · {t('admin.questions')}</h2>
          <Button variant="ghost" onClick={() => setQuestions((q) => [...q, emptyQuestion()])}>
            <LuPlus className="inline-block size-4 align-[-0.2em]" aria-hidden="true" /> {t('admin.addQuestion')}
          </Button>
        </div>
        {questions.map((q, qi) => (
          <fieldset key={qi} className="space-y-3 rounded-2xl border border-ink-100/10 bg-ink-900 p-4">
            <div className="flex items-center justify-between">
              <legend className="text-xs font-bold text-ink-500 uppercase">{t('lab.question', { n: qi + 1 })}</legend>
              <button type="button" className="text-xs text-red-600 hover:underline" onClick={() => setQuestions((qs) => qs.filter((_, j) => j !== qi))}>
                {t('admin.removeQuestion')}
              </button>
            </div>
            <Textarea rows={2} placeholder={t('admin.prompt')} value={q.prompt_uz} onChange={(e) => setQ(qi, { prompt_uz: e.target.value })} />
            {q.options.map((o, oi) => (
              <div key={oi} className="flex items-center gap-2">
                <input
                  type="radio"
                  name={`correct-${qi}`}
                  checked={q.correct_index === oi}
                  onChange={() => setQ(qi, { correct_index: oi })}
                  title={t('admin.correct')}
                  className="size-4 accent-emerald-500"
                />
                <Input
                  value={o}
                  placeholder={t('admin.option', { n: oi + 1 })}
                  onChange={(e) => setQ(qi, { options: q.options.map((x, j) => (j === oi ? e.target.value : x)) })}
                />
                {q.options.length > 2 && (
                  <button
                    type="button"
                    aria-label={t('admin.delete')}
                    className="px-2 text-ink-500 hover:text-red-600"
                    onClick={() =>
                      setQ(qi, {
                        options: q.options.filter((_, j) => j !== oi),
                        correct_index: q.correct_index === oi ? 0 : q.correct_index > oi ? q.correct_index - 1 : q.correct_index,
                      })
                    }
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
            {q.options.length < 8 && (
              <button type="button" className="text-xs font-semibold text-brand-600 hover:underline" onClick={() => setQ(qi, { options: [...q.options, ''] })}>
                <LuPlus className="inline-block size-4 align-[-0.2em]" aria-hidden="true" /> {t('admin.addOption')}
              </button>
            )}
            <Input placeholder={t('admin.explanation')} value={q.explanation} onChange={(e) => setQ(qi, { explanation: e.target.value })} />
          </fieldset>
        ))}

        <div className="sticky bottom-4 flex flex-wrap items-center gap-3 rounded-2xl border border-ink-100/10 bg-ink-900/95 p-4 backdrop-blur">
          <Button type="submit" disabled={busy}>
            {t('admin.save')}
          </Button>
          {!isNew && (
            <>
              <a href={`/lab/${id}`} target="_blank" rel="noreferrer" className="text-sm text-ink-300 hover:text-ink-100">
                {t('courses.open')} <LuExternalLink className="inline-block size-4 align-[-0.2em]" aria-hidden="true" />
              </a>
              <Button variant="danger" onClick={remove} className="ml-auto">
                {t('admin.delete')}
              </Button>
            </>
          )}
          {msg && <p className={`w-full text-sm ${msg.ok ? 'text-emerald-700' : 'text-red-600'}`}>{msg.text}</p>}
        </div>
      </div>
    </form>
  )
}
