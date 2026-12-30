/**
 * Test vaqti qoidalari (server va brauzer uchun bitta manba).
 * Har savolga alohida 30 soniya: savoldan chiqilganda uning vaqti to'xtaydi, qaytilganda qolganidan davom etadi.
 * Vaqti tugagan savolning javobi o'zgarmaydi. Server butun test muddatini (savollar soni × 30 soniya) tekshiradi.
 */
export const QUESTION_SEC = 30
/** Javob yo'lda kechiksa ham qabul qilinadigan qo'shimcha vaqt */
export const GRACE_SEC = 15

/** Test oynasidan shuncha marta chiqilsa test o'zi yakunlanadi */
export const MAX_EXITS = 3

export const testLimitSec = (questions: number) => questions * QUESTION_SEC

/** Boshlangan urinish tugashiga qolgan vaqt (soniya, qo'shimcha vaqtsiz); boshlanmagan bo'lsa null. Manfiy: muddat o'tgan */
export function attemptLeftSec(startedAt: unknown, questions: number, now = Date.now()): number | null {
  const at = typeof startedAt === 'string' ? Date.parse(startedAt) : NaN
  return Number.isNaN(at) ? null : testLimitSec(questions) - (now - at) / 1000
}

export interface QuizRun {
  /** Server bergan boshlanish vaqti: sahifa yangilanganda shu urinish davom etadi */
  startedAt: string
  /** Test tarkibi belgisi: savollar tahrirlangan bo'lsa saqlangan holat ishlatilmaydi */
  rev: string
  /** Savollar tartibi */
  order: number[]
  answers: Record<number, number>
  /** Har savolning qolgan vaqti (ms), hozirgi savolniki enteredAt paytidagi qiymat */
  left: Record<number, number>
  index: number
  enteredAt: number
  /** Test oynasidan necha marta chiqilgan (boshqa oyna, butun ekrandan chiqish, sahifani yangilash) */
  exits?: number
}

/** leftSec: serverdagi qolgan muddat. Urinish boshqa oynada boshlangan bo'lsa kam bo'ladi va savollarga teng bo'linadi */
export function newRun(startedAt: string, rev: string, order: number[], leftSec: number, now: number): QuizRun {
  const each = Math.min(QUESTION_SEC, leftSec / order.length) * 1000
  return { startedAt, rev, order, answers: {}, left: Object.fromEntries(order.map((id) => [id, each])), index: 0, enteredAt: now }
}

/** O'quvchi test oynasidan chiqdi: vaqt to'xtamaydi, chiqishlar sanaladi */
export const countExit = (run: QuizRun): QuizRun => ({ ...run, exits: (run.exits ?? 0) + 1 })
export const mustClose = (run: QuizRun) => (run.exits ?? 0) >= MAX_EXITS

/** Savolning hozirgi qolgan vaqti (ms) */
export function leftOf(run: QuizRun, id: number, now: number): number {
  const spent = run.order[run.index] === id ? Math.max(0, now - run.enteredAt) : 0
  return Math.max(0, run.left[id] - spent)
}

/** Boshqa savolga o'tish: hozirgisining sarflangan vaqti yozib qo'yiladi */
export function goTo(run: QuizRun, index: number, now: number): QuizRun {
  if (index < 0 || index >= run.order.length || index === run.index) return run
  const id = run.order[run.index]
  return { ...run, left: { ...run.left, [id]: leftOf(run, id, now) }, index, enteredAt: now }
}

/** Javobni belgilash yoki o'zgartirish; savol vaqti tugagan bo'lsa o'zgarmaydi */
export function pick(run: QuizRun, option: number, now: number): QuizRun {
  const id = run.order[run.index]
  return leftOf(run, id, now) > 0 ? { ...run, answers: { ...run.answers, [id]: option } } : run
}

/**
 * Hozirgi savol vaqti tugaganda qaysi savolga o'tiladi: keyingi vaqti borlardan birinchisi,
 * bo'lmasa oldinda qolib ketgan javobsiz savol. Hech biri qolmasa null: test yakunlanadi.
 */
export function afterTimeout(run: QuizRun, now: number): number | null {
  const open = (i: number) => leftOf(run, run.order[i], now) > 0
  for (let i = run.index + 1; i < run.order.length; i++) if (open(i)) return i
  for (let i = 0; i < run.index; i++) if (open(i) && run.answers[run.order[i]] === undefined) return i
  return null
}
