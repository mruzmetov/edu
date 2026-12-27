import { looksOld, toNew } from '../../../../shared/alphabet'
import { DEFAULT_LANGUAGE, type LanguageId } from '../../../../shared/languages'
import { isTyping, parsePractice, type Practice, type PracticeStep, type StepKind } from '../../../../shared/practice'

/** Muharrirdagi bosqich: qatorlar bitta matn maydonida turadi */
export interface StepForm {
  /** React kaliti: bosqichlar joyi almashganda maydon fokusini yo'qotmaydi */
  key: string
  kind: StepKind
  text: string
  /** Bosh harflar Shift bilan yozilsin (faqat yozish bosqichlarida ma'noli) */
  caps: boolean
}

let seq = 0
export const newStep = (kind: StepKind = 'gap', text = '', caps = false): StepForm => ({ key: `s${++seq}`, kind, text, caps })
export const toForm = (p: Practice | null | undefined): StepForm[] => (p?.steps ?? []).map((s) => newStep(s.kind, s.items.join('\n'), !!s.caps))

/** Serverga yuboriladigan ko'rinish; bosqich yo'q bo'lsa null (mashq olib tashlanadi) */
export const fromForm = (steps: StepForm[], lang: LanguageId = DEFAULT_LANGUAGE): { alphabet: LanguageId; steps: PracticeStep[] } | null =>
  (steps.length ? { alphabet: lang, steps: steps.map((s) => ({ kind: s.kind, items: s.text.split('\n'), ...(s.caps && isTyping(s.kind) ? { caps: true as const } : {}) })) } : null)

export interface FormProblem {
  reason: string
  /** Formadagi bosqich tartibi */
  step?: number
  /** Matn maydonidagi haqiqiy qator (bo'sh qatorlar ham sanaladi) */
  line?: number
}

/** Saqlashdan oldingi tekshiruv: server bilan bir xil qoida (shared/practice.ts), faqat qator raqami formadagidek */
export function checkForm(steps: StepForm[], lang: LanguageId = DEFAULT_LANGUAGE): FormProblem | null {
  const r = parsePractice(fromForm(steps, lang))
  if (r.ok) return null
  if (r.step === undefined || r.item === undefined) return { reason: r.reason, step: r.step }
  const filled = steps[r.step].text.split('\n').flatMap((l, i) => (l.trim() ? [i] : []))
  return { reason: r.reason, step: r.step, line: filled[r.item] }
}

/** Har qatorni alohida o'giradi: qatorlar soni va bo'sh qatorlar saqlanadi */
export const convertText = (text: string) =>
  text
    .split('\n')
    .map((l) => toNew(l))
    .join('\n')
export const hasOldSpelling = (text: string) => text.split('\n').some(looksOld)
