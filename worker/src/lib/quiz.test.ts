import { describe, expect, it } from 'vitest'
import { MAX_EXITS, QUESTION_SEC, afterTimeout, attemptLeftSec, countExit, goTo, leftOf, mustClose, newRun, pick, testLimitSec } from '../../../shared/quiz'

const T0 = 1_800_000_000_000
const sec = (n: number) => T0 + n * 1000
const start = () => newRun(new Date(T0).toISOString(), 'r1', [11, 12, 13], testLimitSec(3), T0)

describe('Test vaqti: har savolga 30 soniya', () => {
  it('savoldan chiqilganda vaqti to\'xtaydi, qaytilganda qolganidan davom etadi', () => {
    expect(QUESTION_SEC).toBe(30)
    let run = goTo(start(), 1, sec(10))
    expect([leftOf(run, 11, sec(25)), leftOf(run, 12, sec(25))]).toEqual([20_000, 15_000])
    run = goTo(run, 0, sec(25))
    expect([leftOf(run, 11, sec(30)), leftOf(run, 12, sec(30))]).toEqual([15_000, 15_000])
  })

  it('oldingi javob savolning vaqti ichida o\'zgaradi, vaqti tugagach o\'zgarmaydi', () => {
    let run = pick(start(), 2, sec(5))
    run = goTo(run, 1, sec(10))
    run = pick(goTo(run, 0, sec(12)), 0, sec(20))
    expect(run.answers).toEqual({ 11: 0 })
    // 10 + 20 = 30 soniya sarflandi
    expect(pick(run, 3, sec(32)).answers).toEqual({ 11: 0 })
  })

  it('vaqt tugaganda keyingi ochiq savolga, bo\'lmasa javobsiz qolganiga o\'tadi, hech biri qolmasa yakunlaydi', () => {
    let run = start()
    expect(afterTimeout(run, sec(30))).toBe(1)
    // 1-savol javobsiz o'tkazib yuborilgan, 2-siga javob berilgan
    run = pick(goTo(run, 1, sec(5)), 1, sec(6))
    run = goTo(run, 2, sec(7))
    expect(afterTimeout(run, sec(37))).toBe(0)
    run = { ...run, answers: { ...run.answers, 11: 0 } }
    expect(afterTimeout(run, sec(37))).toBeNull()
  })

  it('chegaradan tashqariga o\'tmaydi; boshqa oynada davom etganda qolgan muddat bo\'linadi', () => {
    const run = start()
    expect([goTo(run, -1, sec(1)), goTo(run, 3, sec(1)), goTo(run, 0, sec(1))]).toEqual([run, run, run])
    expect(newRun('', 'r1', [1, 2, 3], 45, T0).left).toEqual({ 1: 15_000, 2: 15_000, 3: 15_000 })
  })

  it('testdan 3-chiqishda yakunlanadi; chiqish vaqt va javoblarni o\'zgartirmaydi, savol almashsa ham sanoq qoladi', () => {
    expect(MAX_EXITS).toBe(3)
    let run = countExit(pick(start(), 1, sec(2)))
    run = goTo(countExit(run), 1, sec(10))
    expect([run.exits, mustClose(run), run.answers, leftOf(run, 11, sec(12))]).toEqual([2, false, { 11: 1 }, 20_000])
    expect([mustClose(start()), mustClose(countExit(run))]).toEqual([false, true])
  })

  it('urinish muddati boshlangan vaqtdan hisoblanadi', () => {
    const at = new Date(T0).toISOString()
    expect([attemptLeftSec(at, 3, sec(20)), attemptLeftSec(at, 3, sec(100)), attemptLeftSec(null, 3, sec(1))]).toEqual([70, -10, null])
  })
})
