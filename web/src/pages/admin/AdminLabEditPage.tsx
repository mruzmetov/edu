import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { apiGet, apiPost, apiPut, apiDelete } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { isoToLocalInput, localInputToIso } from '../../lib/dates'
import { PanelPageHeader } from '../../components/layout/PanelPageHeader'
import { Badge, ButtonLink, Card, ErrorNote, Skeleton, cx } from '../../components/ui'
import { Icon } from '../../components/icons/Icon'
import { Button, Field, FormSection, IconButton, Input, ReviewPill, Select, Textarea, Toggle, errorField, errorMessage, reviewState, useConfirm } from './ui'
import { useUnsavedGuard } from './useUnsavedGuard'
import { useScope } from './scope'
import type { Practice } from '../../../../shared/practice'
import { DEFAULT_LANGUAGE, type LanguageId } from '../../../../shared/languages'
import { PracticeEditor } from '../../components/practice/PracticeEditor'
import { checkForm, fromForm, toForm, type StepForm } from '../../components/practice/practiceForm'

interface Question {
  prompt_uz: string
  prompt_ru: string
  options: string[]
  /** Variantlarning ruscha matni; options bilan bir xil uzunlikda (bo'sh joy = tarjima yo'q) */
  options_ru: string[]
  correct_index: number
  explanation: string
}

const emptyQuestion = (): Question => ({ prompt_uz: '', prompt_ru: '', options: ['', ''], options_ru: ['', ''], correct_index: 0, explanation: '' })

/** Tayyorlik ro'yxatidagi bitta qator */
function Check({ state, label }: { state: 'ok' | 'missing' | 'optional'; label: string }) {
  const { t } = useTranslation()
  return (
    <li className="flex items-center gap-2.5 py-1.5 text-sm">
      <span
        className={cx(
          'grid size-6 shrink-0 place-items-center rounded-full',
          state === 'ok' ? 'bg-emerald-500/12 text-emerald-700' : state === 'missing' ? 'bg-sand-300/50 text-sand-700' : 'bg-ink-800 text-ink-500',
        )}
        aria-hidden="true"
      >
        <Icon name={state === 'ok' ? 'check' : state === 'missing' ? 'help' : 'clock'} className="size-3.5" strokeWidth={2.4} />
      </span>
      <span className={cx('flex-1', state === 'ok' ? 'text-ink-100' : 'text-ink-300')}>{label}</span>
      <span className={cx('text-xs font-semibold', state === 'ok' ? 'text-emerald-700' : state === 'missing' ? 'text-sand-700' : 'text-ink-500')}>
        {state === 'ok' ? t('adminUi.labEdit.checkOk') : state === 'missing' ? t('adminUi.labEdit.checkMissing') : t('adminUi.labEdit.checkOptional')}
      </span>
    </li>
  )
}

export function AdminLabEditPage() {
  const { id } = useParams()
  const isNew = id === 'yangi'
  const { t } = useTranslation()
  const navigate = useNavigate()
  const scope = useScope()
  // Kurslar ro'yxatidagi «dars qo'shish» tugmasi kursni oldindan tanlab beradi (?kurs=ID)
  const [search] = useSearchParams()
  const presetCourse = isNew ? (search.get('kurs') ?? '') : ''
  const { data: courses } = useApi<{ data: { id: number; title_uz: string }[] }>(`${scope.api}/courses`)
  const { data: subjects } = useApi<{ data: { id: number; name_uz: string }[] }>(scope.teacher ? null : '/admin/subjects')
  const { confirm, dialog } = useConfirm()

  const [form, setForm] = useState({
    title_uz: '',
    title_ru: '',
    summary_uz: '',
    summary_ru: '',
    course_id: presetCourse,
    subject_id: '',
    youtube: '',
    presentation_url: '',
    simulation_url: '',
    pass_percent: 70,
    sort_order: 0,
    due_at: '',
    is_published: false,
    is_free_preview: false,
  })
  const [badField, setBadField] = useState<string | null>(null)
  const [transcriptText, setTranscriptText] = useState('')
  // Joriy transkripsiyani o'chirish belgisi: saqlanganda kuchga kiradi
  const [clearTranscript, setClearTranscript] = useState(false)
  const [existingCues, setExistingCues] = useState(0)
  const [questions, setQuestions] = useState<Question[]>([])
  const [practice, setPractice] = useState<StepForm[]>([])
  const [practiceLang, setPracticeLang] = useState<LanguageId>(DEFAULT_LANGUAGE)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  // Faqat ko'rinish uchun: mavjud laboratoriya yuklanayotganini va yuklash xatosini ko'rsatish
  const [loaded, setLoaded] = useState(isNew)
  const [loadErr, setLoadErr] = useState<string | null>(null)
  /** Serverdagi tekshiruv holati (forma maydoni emas) */
  const [review, setReview] = useState<{ status: string | null; note: string | null; coursePublished: boolean; wasPublished: boolean }>({ status: null, note: null, coursePublished: false, wasPublished: false })
  /** Test variantlarining ruscha maydonlari ko'rsatilsinmi */
  const [showRu, setShowRu] = useState(false)
  // Oxirgi saqlangan (yoki yuklangan) holat: undan farq bo'lsa sahifadan chiqishda ogohlantiriladi
  const snapshot = useMemo(() => JSON.stringify([form, questions, transcriptText, clearTranscript, fromForm(practice, practiceLang)]), [form, questions, transcriptText, clearTranscript, practice, practiceLang])
  const saved = useRef<string | null>(isNew ? snapshot : null)
  const dirty = loaded && !loadErr && saved.current !== null && saved.current !== snapshot
  const guard = useUnsavedGuard(dirty)

  useEffect(() => {
    if (isNew) return
    apiGet<{ lab: Record<string, unknown> & { transcript: unknown[]; practice?: Practice | null }; questions: (Omit<Question, 'prompt_ru' | 'explanation' | 'options_ru'> & { prompt_ru: string | null; explanation: string | null; options_ru: string[] | null })[] }>(`${scope.api}/labs/${id}`)
      .then((r) => {
        const l = r.lab
        const next = {
          title_uz: String(l.title_uz ?? ''),
          title_ru: String(l.title_ru ?? ''),
          summary_uz: String(l.summary_uz ?? ''),
          summary_ru: String(l.summary_ru ?? ''),
          course_id: l.course_id ? String(l.course_id) : '',
          subject_id: l.subject_id ? String(l.subject_id) : '',
          youtube: l.youtube_id ? `https://youtu.be/${l.youtube_id}` : '',
          presentation_url: String(l.presentation_url ?? ''),
          simulation_url: String(l.simulation_url ?? ''),
          pass_percent: Number(l.pass_percent ?? 70),
          sort_order: Number(l.sort_order ?? 0),
          due_at: isoToLocalInput(l.due_at as string | null),
          // Tekshiruvdagi dars o'qituvchi uchun "e'lon qilishga yuborilgan": belgi yoqilgan holda ko'rinadi
          is_published: !!l.is_published || l.review_status === 'review',
          is_free_preview: !!l.is_free_preview,
        }
        const qs = r.questions.map((q) => ({
          prompt_uz: q.prompt_uz,
          prompt_ru: q.prompt_ru ?? '',
          options: q.options,
          options_ru: q.options.map((_, i) => q.options_ru?.[i] ?? ''),
          correct_index: q.correct_index,
          explanation: q.explanation ?? '',
        }))
        setForm(next)
        setExistingCues(l.transcript.length)
        setQuestions(qs)
        const steps = toForm(l.practice)
        const lang = l.practice?.alphabet ?? DEFAULT_LANGUAGE
        setPractice(steps)
        setPracticeLang(lang)
        setShowRu(qs.some((q) => q.options_ru.some((o) => o.trim())))
        setReview({ status: (l.review_status as string | null) ?? null, note: (l.review_note as string | null) ?? null, coursePublished: !!l.course_published, wasPublished: !!l.is_published })
        saved.current = JSON.stringify([next, qs, '', false, fromForm(steps, lang)])
        setLoaded(true)
      })
      .catch((x) => {
        setLoadErr(errorMessage(x))
        setLoaded(true)
      })
  }, [id, isNew])

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }))
  const setQ = (i: number, patch: Partial<Question>) => setQuestions((qs) => qs.map((q, j) => (j === i ? { ...q, ...patch } : q)))

  async function save(e: FormEvent) {
    e.preventDefault()
    // Mashqdagi xato shu yerda ushlanadi: qaysi bosqich va qator ekani bo'limning o'zida yozib turiladi
    if (checkForm(practice, practiceLang)) {
      setMsg({ ok: false, text: t('errors.practice_invalid') })
      document.getElementById('practice')?.scrollIntoView({ block: 'start', behavior: 'smooth' })
      return
    }
    setBusy(true)
    setMsg(null)
    setBadField(null)
    // Yangi darsda belgi qo'yilmagan bo'lsa yuborilmaydi: kursning birinchi darsini server o'zi tanishuv darsi qiladi
    const body = { ...form, is_free_preview: isNew && !form.is_free_preview ? undefined : form.is_free_preview, due_at: localInputToIso(form.due_at), course_id: form.course_id ? Number(form.course_id) : null, subject_id: form.subject_id ? Number(form.subject_id) : null, transcript_text: transcriptText || undefined, transcript_clear: (clearTranscript && !transcriptText.trim()) || undefined, questions, practice: fromForm(practice, practiceLang) }
    try {
      let pending = false
      if (isNew) {
        const r = await apiPost<{ data: { id: number; pending?: boolean } }>(`${scope.api}/labs`, body)
        pending = !!r.data.pending
        navigate(`${scope.base}/laboratoriyalar/${r.data.id}`, { replace: true })
      } else {
        const r = await apiPut<{ data?: { pending?: boolean } }>(`${scope.api}/labs/${id}`, body)
        pending = !!r.data?.pending
      }
      if (transcriptText) setExistingCues(-1)
      else if (clearTranscript) setExistingCues(0)
      setTranscriptText('')
      setClearTranscript(false)
      saved.current = JSON.stringify([form, questions, '', false, fromForm(practice, practiceLang)])
      if (scope.teacher) setReview((v) => ({ ...v, status: pending ? 'review' : form.is_published ? null : v.status === 'review' ? null : v.status, note: pending || form.is_published ? null : v.note, wasPublished: form.is_published && !pending }))
      else setReview((v) => ({ ...v, status: form.is_published ? null : v.status, note: form.is_published ? null : v.note, wasPublished: form.is_published }))
      setMsg({ ok: true, text: pending ? t('adminUi.review.labSubmitted') : t('admin.saved') })
    } catch (err) {
      setMsg({ ok: false, text: errorMessage(err) })
      // Server qaysi maydon noto'g'riligini aytsa, o'sha maydon belgilanadi va ko'rinadigan joyga keltiriladi
      const field = errorField(err)
      setBadField(field)
      if (field) requestAnimationFrame(() => document.querySelector('[aria-invalid="true"]')?.scrollIntoView({ block: 'center', behavior: 'smooth' }))
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!(await confirm(t('admin.confirmDelete'), { detail: form.title_uz || undefined }))) return
    try {
      await apiDelete(`${scope.api}/labs/${id}`)
      navigate(`${scope.base}/laboratoriyalar`)
    } catch (err) {
      setMsg({ ok: false, text: errorMessage(err) })
    }
  }

  // Tayyorlik tekshiruvi (faqat maslahat, saqlashni to'smaydi)
  const hasTranscript = transcriptText.trim().length > 0 || (existingCues !== 0 && !clearTranscript)
  const questionsComplete = questions.length > 0 && questions.every((q) => q.prompt_uz.trim() && q.options.filter((o) => o.trim()).length >= 2 && q.options[q.correct_index]?.trim())
  // Mashqning o'zi to'liq dars bo'la oladi: video, slayd va test shart emas
  const practiceOnly = practice.length > 0
  const checks: { state: 'ok' | 'missing' | 'optional'; label: string }[] = [
    { state: form.title_uz.trim() ? 'ok' : 'missing', label: t('adminUi.labEdit.checks.title') },
    { state: form.youtube.trim() ? 'ok' : practiceOnly ? 'optional' : 'missing', label: t('adminUi.labEdit.checks.video') },
    { state: hasTranscript ? 'ok' : 'optional', label: t('adminUi.labEdit.checks.transcript') },
    { state: form.presentation_url.trim() ? 'ok' : practiceOnly ? 'optional' : 'missing', label: t('adminUi.labEdit.checks.slides') },
    { state: practice.length > 0 ? (checkForm(practice, practiceLang) ? 'missing' : 'ok') : 'optional', label: t('adminUi.labEdit.checks.practice') },
    { state: questions.length > 0 ? 'ok' : practiceOnly ? 'optional' : 'missing', label: t('adminUi.labEdit.checks.questions') },
    { state: questionsComplete ? 'ok' : questions.length === 0 ? 'optional' : 'missing', label: t('adminUi.labEdit.checks.questionsComplete') },
    { state: form.simulation_url.trim() ? 'ok' : 'optional', label: t('adminUi.labEdit.checks.simulation') },
  ]
  const ready = checks.filter((c) => c.state === 'ok').length

  const pageTitle = isNew ? t('adminUi.labEdit.newTitle') : form.title_uz || t('admin.edit')

  return (
    <div className="space-y-6">
      <PanelPageHeader
        eyebrow={t('adminUi.groups.content')}
        title={pageTitle}
        subtitle={isNew ? t('adminUi.labEdit.subtitleNew') : t('adminUi.labEdit.subtitleEdit')}
        actions={
          <>
            {!isNew && loaded && <ReviewPill state={reviewState({ is_published: review.wasPublished, review_status: review.status })} />}
            <ButtonLink to={`${scope.base}/laboratoriyalar`} variant="outline" size="sm">
              <Icon name="chevronLeft" className="size-4" />
              {t('adminUi.labEdit.backToList')}
            </ButtonLink>
          </>
        }
      />

      {loadErr && <ErrorNote>{loadErr}</ErrorNote>}
      {loaded && !loadErr && review.status === 'returned' && review.note && (
        <div role="note" className="rounded-2xl border border-rose-500/25 bg-rose-300/20 px-4 py-3 text-sm text-ink-100">
          <p className="text-xs font-bold text-rose-700 uppercase">{t('adminUi.review.adminNote')}</p>
          <p className="mt-1 whitespace-pre-line">{review.note}</p>
          {scope.teacher && <p className="mt-1.5 text-xs text-ink-500">{t('adminUi.review.fixAndResend')}</p>}
        </div>
      )}

      {!loaded ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-6">
            <Skeleton className="h-72 rounded-3xl" />
            <Skeleton className="h-56 rounded-3xl" />
          </div>
          <Skeleton className="h-80 rounded-3xl" />
        </div>
      ) : loadErr ? null : (
        // Yuklash xato bo'lsa forma ko'rsatilmaydi: bo'sh ma'lumot bilan ustidan yozib yuborilmasin
        <form onSubmit={save} className="space-y-6">
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0 space-y-6">
              <FormSection icon="book" title={t('adminUi.labEdit.sections.basics')} hint={t('adminUi.labEdit.sections.basicsHint')}>
                <Field label={t('admin.fields.titleUz')}>
                  <Input required value={form.title_uz} onChange={(e) => set('title_uz', e.target.value)} />
                </Field>
                <Field label={t('admin.fields.titleRu')}>
                  <Input value={form.title_ru} onChange={(e) => set('title_ru', e.target.value)} />
                </Field>
                <Field label={t('admin.fields.summaryUz')}>
                  <Textarea rows={2} value={form.summary_uz} onChange={(e) => set('summary_uz', e.target.value)} />
                </Field>
                <Field label={t('admin.fields.summaryRu')}>
                  <Textarea rows={2} value={form.summary_ru} onChange={(e) => set('summary_ru', e.target.value)} />
                </Field>
                <div className={cx('grid gap-4', !scope.teacher && 'sm:grid-cols-2')}>
                  <Field
                    label={t('admin.fields.course')}
                    hint={
                      scope.teacher && courses && courses.data.length === 0 ? (
                        <>
                          {t('adminUi.teach.noCoursesText')}{' '}
                          <Link to={`${scope.base}/kurslar`} className="font-semibold text-brand-600 hover:underline">
                            {t('adminUi.teach.goCourses')}
                          </Link>
                        </>
                      ) : undefined
                    }
                  >
                    {/* O'qituvchi darsni faqat o'z kursiga qo'shadi: kurs majburiy */}
                    <Select required={scope.teacher} value={form.course_id} onChange={(e) => set('course_id', e.target.value)}>
                      <option value="">{scope.teacher ? t('adminUi.teach.pickCourse') : t('admin.fields.noCourse')}</option>
                      {courses?.data.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title_uz}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  {!scope.teacher && (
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
                  )}
                </div>
              </FormSection>

              <FormSection id="video" icon="play" step={1} title={t('lab.tabs.video')} hint={t('adminUi.labEdit.sections.videoHint')}>
                <Field label={t('admin.fields.youtube')}>
                  <Input value={form.youtube} onChange={(e) => set('youtube', e.target.value)} placeholder="https://youtu.be/..." />
                </Field>
                <Field
                  label={t('admin.fields.transcript')}
                  hint={
                    <>
                      {t('admin.fields.transcriptHint')}
                      {existingCues > 0 && !clearTranscript && <> {t('admin.fields.transcriptKeep', { n: existingCues })}</>}
                    </>
                  }
                >
                  {existingCues !== 0 && !transcriptText.trim() && (
                    <p className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      {clearTranscript ? (
                        <>
                          <span className="font-semibold text-red-700">{t('adminUi.labEdit.transcriptRemoved')}</span>
                          <button type="button" onClick={() => setClearTranscript(false)} className="font-semibold text-brand-700 hover:underline">
                            {t('adminUi.labEdit.transcriptUndo')}
                          </button>
                        </>
                      ) : (
                        <button type="button" onClick={() => setClearTranscript(true)} className="inline-flex items-center gap-1.5 font-semibold text-red-700 hover:underline">
                          <Icon name="trash" className="size-3.5" />
                          {t('adminUi.labEdit.transcriptRemove')}
                        </button>
                      )}
                    </p>
                  )}
                  <input
                    type="file"
                    accept=".vtt,.srt,text/vtt"
                    aria-label={t('adminUi.labEdit.transcriptFile')}
                    className="mb-2 block w-full text-xs text-ink-300 file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-brand-50 file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-brand-700 hover:file:bg-brand-100"
                    onChange={async (e) => {
                      const f = e.target.files?.[0]
                      if (f) setTranscriptText(await f.text())
                    }}
                  />
                  <Textarea rows={5} value={transcriptText} onChange={(e) => setTranscriptText(e.target.value)} placeholder={'WEBVTT\n\n00:00:00.000 --> 00:00:04.000\n...'} className="font-mono text-xs" />
                </Field>
              </FormSection>

              <FormSection id="slides" icon="slides" step={2} title={t('lab.tabs.slides')} hint={t('adminUi.labEdit.sections.slidesHint')}>
                <Field label={t('admin.fields.presentation')}>
                  <Input value={form.presentation_url} aria-invalid={badField === 'presentation_url' || undefined} onChange={(e) => set('presentation_url', e.target.value)} placeholder="https://docs.google.com/presentation/d/.../embed" />
                </Field>
              </FormSection>

              <FormSection
                id="practice"
                icon="keyboard"
                step={3}
                title={t('lab.tabs.practice')}
                hint={t('adminUi.labEdit.sections.practiceHint')}
                action={<Badge tone={practice.length ? 'brand' : 'neutral'}>{t('adminUi.practiceEdit.count', { count: practice.length })}</Badge>}
              >
                <PracticeEditor steps={practice} lang={practiceLang} onChange={setPractice} onLang={setPracticeLang} />
              </FormSection>

              <FormSection
                id="test"
                icon="test"
                step={4}
                title={t('admin.questions')}
                hint={t('adminUi.labEdit.sections.testHint')}
                action={<Badge tone={questions.length ? 'brand' : 'neutral'}>{t('adminUi.labEdit.questionCount', { count: questions.length })}</Badge>}
              >
                {questions.length > 0 && (
                  <div className="rounded-2xl bg-ink-950/80 px-3.5 py-3">
                    <Toggle checked={showRu} onChange={setShowRu} label={t('adminUi.labEdit.optionsRu')} />
                    <p className="mt-2 text-xs text-ink-500">{t('adminUi.labEdit.optionsRuHint')}</p>
                  </div>
                )}
                {questions.length === 0 && (
                  <div className="rounded-2xl border border-dashed border-ink-100/12 bg-ink-950/60 px-5 py-8 text-center">
                    <p className="font-semibold text-ink-100">{t('adminUi.labEdit.noQuestions')}</p>
                    <p className="mt-1 text-sm text-ink-500">{t('adminUi.labEdit.noQuestionsText')}</p>
                  </div>
                )}
                {questions.map((q, qi) => (
                  <fieldset key={qi} className="space-y-3 rounded-2xl border border-ink-100/8 bg-ink-950/60 p-4">
                    <legend className="sr-only">{t('lab.question', { n: qi + 1 })}</legend>
                    <div className="flex items-center justify-between gap-2">
                      <p className="inline-flex items-center gap-2 text-xs font-bold tracking-wide text-brand-700 uppercase" aria-hidden="true">
                        <span className="grid size-6 place-items-center rounded-lg bg-brand-500 text-[11px] text-white tabular-nums">{qi + 1}</span>
                        {t('lab.question', { n: qi + 1 })}
                      </p>
                      <IconButton icon="trash" tone="danger" label={t('admin.removeQuestion')} onClick={() => setQuestions((qs) => qs.filter((_, j) => j !== qi))} />
                    </div>
                    <Textarea rows={2} aria-label={t('admin.prompt')} placeholder={t('admin.prompt')} value={q.prompt_uz} onChange={(e) => setQ(qi, { prompt_uz: e.target.value })} />
                    <Textarea rows={2} aria-label={t('admin.promptRu')} placeholder={t('admin.promptRu')} value={q.prompt_ru} onChange={(e) => setQ(qi, { prompt_ru: e.target.value })} />
                    <div className="space-y-2">
                      {q.options.map((o, oi) => {
                        const correct = q.correct_index === oi
                        return (
                          <div key={oi} className={cx('flex flex-wrap items-center gap-2 rounded-2xl border px-2 py-1.5 transition sm:flex-nowrap', correct ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-transparent')}>
                            <input
                              type="radio"
                              name={`correct-${qi}`}
                              checked={correct}
                              onChange={() => setQ(qi, { correct_index: oi })}
                              title={t('admin.correct')}
                              aria-label={t('adminUi.labEdit.correctOption', { n: oi + 1 })}
                              className="ml-1 size-4 shrink-0 accent-emerald-500"
                            />
                            <Input
                              value={o}
                              aria-label={t('admin.option', { n: oi + 1 })}
                              placeholder={t('admin.option', { n: oi + 1 })}
                              onChange={(e) => setQ(qi, { options: q.options.map((x, j) => (j === oi ? e.target.value : x)) })}
                              className="min-w-0 flex-1"
                            />
                            {showRu && (
                              <Input
                                value={q.options_ru[oi] ?? ''}
                                lang="ru"
                                aria-label={t('adminUi.labEdit.optionRu', { n: oi + 1 })}
                                placeholder={t('adminUi.labEdit.optionRu', { n: oi + 1 })}
                                onChange={(e) => setQ(qi, { options_ru: q.options.map((_, j) => (j === oi ? e.target.value : (q.options_ru[j] ?? ''))) })}
                                className="order-last w-full min-w-0 sm:order-none sm:w-auto sm:flex-1"
                              />
                            )}
                            {correct && (
                              <Badge tone="success" className="hidden shrink-0 normal-case tracking-normal sm:inline-flex">
                                {t('admin.correct')}
                              </Badge>
                            )}
                            {q.options.length > 2 && (
                              <IconButton
                                icon="close"
                                tone="danger"
                                label={t('adminUi.labEdit.removeOption', { n: oi + 1 })}
                                onClick={() =>
                                  setQ(qi, {
                                    options: q.options.filter((_, j) => j !== oi),
                                    options_ru: q.options.map((_, j) => q.options_ru[j] ?? '').filter((_, j) => j !== oi),
                                    correct_index: q.correct_index === oi ? 0 : q.correct_index > oi ? q.correct_index - 1 : q.correct_index,
                                  })
                                }
                              />
                            )}
                          </div>
                        )
                      })}
                    </div>
                    {q.options.length < 8 && (
                      <button type="button" className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-brand-600 hover:bg-brand-50" onClick={() => setQ(qi, { options: [...q.options, ''], options_ru: [...q.options.map((_, j) => q.options_ru[j] ?? ''), ''] })}>
                        <Icon name="plus" className="size-3.5" />
                        {t('admin.addOption')}
                      </button>
                    )}
                    <Input aria-label={t('admin.explanation')} placeholder={t('admin.explanation')} value={q.explanation} onChange={(e) => setQ(qi, { explanation: e.target.value })} />
                  </fieldset>
                ))}
                <button
                  type="button"
                  onClick={() => setQuestions((q) => [...q, emptyQuestion()])}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-brand-300 bg-brand-50/50 px-4 py-3 text-sm font-semibold text-brand-700 transition hover:bg-brand-50"
                >
                  <Icon name="plus" className="size-4" />
                  {t('admin.addQuestion')}
                </button>
              </FormSection>

              <FormSection id="sim" icon="monitor" step={5} title={t('lab.tabs.sim')} hint={t('adminUi.labEdit.sections.simHint')}>
                <Field label={t('admin.fields.simulation')}>
                  <Input value={form.simulation_url} aria-invalid={badField === 'simulation_url' || undefined} onChange={(e) => set('simulation_url', e.target.value)} placeholder="https://phet.colorado.edu/sims/html/..." />
                </Field>
              </FormSection>
            </div>

            <aside className="space-y-6 lg:sticky lg:top-20">
              <FormSection icon="target" title={t('adminUi.labEdit.sections.publish')}>
                <div className="grid grid-cols-2 gap-3">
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
                <div className="rounded-2xl bg-ink-950/80 px-3.5 py-3">
                  <Toggle checked={form.is_published} onChange={(v) => set('is_published', v)} label={t('admin.fields.isPublished')} />
                  <p className="mt-2 text-xs text-ink-500">
                    {!scope.teacher
                      ? t('adminUi.labEdit.publishRule')
                      : review.status === 'review'
                        ? t('adminUi.teach.labInReview')
                        : review.coursePublished && !review.wasPublished
                          ? t('adminUi.teach.labNeedsApproval')
                          : t('adminUi.teach.labPublishHint')}
                  </p>
                </div>
                {/* Pullik kursda to'lovsiz ochiq dars. Belgini faqat admin qo'yadi (server ham shuni tekshiradi) */}
                {scope.teacher ? (
                  form.is_free_preview && <p className="rounded-2xl bg-ink-950/80 px-3.5 py-3 text-xs text-ink-300">{t('adminUi.labEdit.freePreviewOn')}</p>
                ) : (
                  <div className="rounded-2xl bg-ink-950/80 px-3.5 py-3">
                    <Toggle checked={form.is_free_preview} onChange={(v) => set('is_free_preview', v)} label={t('adminUi.labEdit.freePreview')} />
                    <p className="mt-2 text-xs text-ink-500">{t('adminUi.labEdit.freePreviewHint')}</p>
                  </div>
                )}
              </FormSection>

              <Card>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-ink-100">{t('adminUi.labEdit.sections.checks')}</h2>
                    <p className="text-xs text-ink-500">{t('adminUi.labEdit.sections.checksHint')}</p>
                  </div>
                  <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700 tabular-nums">
                    {ready}/{checks.length}
                  </span>
                </div>
                <ul className="mt-3 divide-y divide-ink-100/6">
                  {checks.map((c) => (
                    <Check key={c.label} state={c.state} label={c.label} />
                  ))}
                </ul>
              </Card>
            </aside>
          </div>

          <div className="sticky bottom-4 z-10 flex flex-wrap items-center gap-3 rounded-3xl border border-ink-100/8 bg-ink-900/95 p-3 pl-4 shadow-pop backdrop-blur">
            <Button type="submit" disabled={busy}>
              <Icon name="check" className="size-4" />
              {busy ? t('adminUi.common.saving') : t('admin.save')}
            </Button>
            {!isNew && (
              <a href={`/lab/${id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-ink-300 hover:bg-brand-50 hover:text-brand-700">
                <Icon name="external" className="size-4" />
                {t('courses.open')}
              </a>
            )}
            {dirty && !msg && (
              <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-sand-700">
                <span className="size-2 rounded-full bg-sand-500" aria-hidden="true" />
                {t('adminUi.labEdit.unsaved')}
              </p>
            )}
            {msg && (
              <p role={msg.ok ? 'status' : 'alert'} className={cx('inline-flex items-center gap-1.5 text-sm font-semibold', msg.ok ? 'text-emerald-700' : 'text-red-700')}>
                <Icon name={msg.ok ? 'checkCircle' : 'help'} className="size-4" />
                {msg.text}
              </p>
            )}
            {!isNew && (
              <Button variant="danger" onClick={remove} className="ml-auto">
                <Icon name="trash" className="size-4" />
                {t('admin.delete')}
              </Button>
            )}
          </div>
        </form>
      )}
      {dialog}
      {guard.dialog}
    </div>
  )
}
