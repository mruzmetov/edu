import { useTranslation } from 'react-i18next'
import { LANGUAGE_IDS, type LanguageId } from '../../../../shared/languages'
import { isTyping, kindsFor, type StepKind } from '../../../../shared/practice'
import { Icon } from '../icons/Icon'
import { Field, Select, Textarea, Toggle } from '../ui'
import { IconButton } from '../../pages/admin/ui'
import { checkForm, convertText, hasOldSpelling, newStep, type FormProblem, type StepForm } from './practiceForm'

/** Har til uchun qator namunasi */
const EXAMPLES: Record<LanguageId, { meet: string; keys: string }> = {
  'uz-new': { meet: 'ş şahar quş', keys: 'şşş ççç şçş' },
  en: { meet: 'a apple cat', keys: 'fff jjj fjf' },
  ru: { meet: 'а мама арбуз', keys: 'ааа ооо аоа' },
}

/** Dars formasidagi mashq bo'limi: til, bosqichlar va har birida qatorma-qator mazmun */
export function PracticeEditor({ steps, lang, onChange, onLang }: { steps: StepForm[]; lang: LanguageId; onChange: (s: StepForm[]) => void; onLang: (l: LanguageId) => void }) {
  const { t } = useTranslation()
  const problem = checkForm(steps, lang)
  const kinds = kindsFor(lang)
  const set = (i: number, patch: Partial<StepForm>) => onChange(steps.map((s, j) => (j === i ? { ...s, ...patch } : s)))
  const move = (i: number, by: number) => {
    const next = [...steps]
    const [s] = next.splice(i, 1)
    next.splice(i + by, 0, s)
    onChange(next)
  }

  return (
    <>
      <Field label={t('adminUi.practiceEdit.language')} hint={t(lang === 'uz-new' ? 'adminUi.practiceEdit.languageHint' : 'adminUi.practiceEdit.languageOther')}>
        <Select value={lang} onChange={(e) => onLang(e.target.value as LanguageId)}>
          {LANGUAGE_IDS.map((l) => (
            <option key={l} value={l}>
              {t(`practice.languages.${l}`)}
            </option>
          ))}
        </Select>
      </Field>

      {steps.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-ink-100/12 bg-ink-950/60 px-5 py-8 text-center">
          <p className="font-semibold text-ink-100">{t('adminUi.practiceEdit.none')}</p>
          <p className="mt-1 text-sm text-ink-500">{t('adminUi.practiceEdit.noneText')}</p>
        </div>
      ) : (
        <p className="rounded-2xl bg-ink-950/80 px-3.5 py-3 text-xs text-ink-500">{t('adminUi.practiceEdit.passHint')}</p>
      )}

      {steps.map((s, i) => {
        const bad = problem?.step === i && s.text.trim() ? problem : null
        const old = lang === 'uz-new' && hasOldSpelling(s.text)
        const count = s.text.split('\n').filter((l) => l.trim()).length
        return (
          <fieldset key={s.key} className="space-y-3 rounded-2xl border border-ink-100/8 bg-ink-950/60 p-4">
            <legend className="sr-only">{t('adminUi.practiceEdit.step', { n: i + 1 })}</legend>
            <div className="flex items-center justify-between gap-2">
              <p className="inline-flex items-center gap-2 text-xs font-bold text-brand-700" aria-hidden="true">
                <span className="grid size-6 place-items-center rounded-lg bg-brand-500 text-[11px] text-white tabular-nums">{i + 1}</span>
                {t('adminUi.practiceEdit.step', { n: i + 1 })}
              </p>
              <span className="flex">
                <IconButton icon="chevronDown" className="rotate-180" label={t('adminUi.practiceEdit.up')} disabled={i === 0} onClick={() => move(i, -1)} />
                <IconButton icon="chevronDown" label={t('adminUi.practiceEdit.down')} disabled={i === steps.length - 1} onClick={() => move(i, 1)} />
                <IconButton icon="trash" tone="danger" label={t('adminUi.practiceEdit.remove')} onClick={() => onChange(steps.filter((_, j) => j !== i))} />
              </span>
            </div>
            <Field label={t('adminUi.practiceEdit.kind')}>
              <Select value={s.kind} onChange={(e) => set(i, { kind: e.target.value as StepKind })}>
                {/* Til almashganda mos kelmay qolgan tur ham ro'yxatda turadi: matn yo'qolmaydi, xabar nimani o'zgartirishni aytadi */}
                {[...kinds, ...(kinds.includes(s.kind) ? [] : [s.kind])].map((k) => (
                  <option key={k} value={k}>
                    {t(`adminUi.practiceEdit.kinds.${k}`)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label={t('adminUi.practiceEdit.items')}
              hint={
                <>
                  {t(`adminUi.practiceEdit.hints.${s.kind}`, { example: s.kind === 'meet' || s.kind === 'keys' ? EXAMPLES[lang][s.kind] : '' })} · {t('adminUi.practiceEdit.itemsCount', { count })}
                </>
              }
            >
              <Textarea rows={Math.min(10, Math.max(4, count + 1))} value={s.text} spellCheck={false} aria-invalid={bad ? true : undefined} onChange={(e) => set(i, { text: e.target.value })} />
            </Field>
            {bad && (
              <p role="status" className="text-sm font-semibold text-red-700">
                <ProblemText problem={bad} />
              </p>
            )}
            {isTyping(s.kind) && <Toggle checked={s.caps} onChange={(caps) => set(i, { caps })} label={t('adminUi.practiceEdit.caps')} />}
            {old && (
              <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-sand-300/30 px-3.5 py-3 text-xs text-ink-100">
                <p className="min-w-0 flex-1 basis-56">{t('adminUi.practiceEdit.convertHint')}</p>
                <button type="button" onClick={() => set(i, { text: convertText(s.text) })} className="inline-flex items-center gap-1.5 rounded-full bg-ink-900 px-3 py-2 font-semibold text-brand-700 hover:bg-brand-50">
                  <Icon name="edit" className="size-3.5" />
                  {t('adminUi.practiceEdit.convert')}
                </button>
              </div>
            )}
          </fieldset>
        )
      })}

      {problem && problem.step === undefined && steps.some((s) => s.text.trim()) && (
        <p role="status" className="text-sm font-semibold text-red-700">
          <ProblemText problem={problem} />
        </p>
      )}

      <button
        type="button"
        onClick={() => onChange([...steps, newStep(steps.length === 0 ? 'meet' : kinds.includes('gap') ? 'gap' : 'keys')])}
        disabled={steps.length >= 12}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-brand-300 bg-brand-50/50 px-4 py-3 text-sm font-semibold text-brand-700 transition hover:bg-brand-50 disabled:opacity-50"
      >
        <Icon name="plus" className="size-4" />
        {t('adminUi.practiceEdit.add')}
      </button>
    </>
  )
}

export function ProblemText({ problem }: { problem: FormProblem }) {
  const { t } = useTranslation()
  const text = t(`adminUi.practiceEdit.reasons.${problem.reason}`)
  if (problem.step === undefined) return <>{text}</>
  if (problem.line === undefined) return <>{t('adminUi.practiceEdit.errorStep', { step: problem.step + 1, reason: text })}</>
  return <>{t('adminUi.practiceEdit.errorAt', { step: problem.step + 1, item: problem.line + 1, reason: text })}</>
}
