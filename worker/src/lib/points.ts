/** XP qoidalari (dizayn hisobotidan): daraja = har 500 XP */
export const XP = {
  lab_video: 30,
  lab_slides: 30,
  lab_test: 40,
  lab_sim: 20,
  review_day: 20, // kuniga bir marta: takrorlash sessiyasi (ref_id = YYYYMMDD)
  certificate: 100, // kurs to'liq tugatildi (ref_id = course_id)
} as const
export const XP_PER_LEVEL = 500

export type XpSource = keyof typeof XP

export function levelFor(total: number) {
  const level = Math.floor(total / XP_PER_LEVEL) + 1
  const into = total % XP_PER_LEVEL
  return { level, into, next: XP_PER_LEVEL, total }
}

/** Mukofotni bir marta yozadi (takroriy so'rov ball qo'shmaydi). Qo'shilgan ballni qaytaradi. */
export async function award(db: D1Database, userId: number, source: XpSource, refId: number): Promise<number> {
  const res = await db
    .prepare(`INSERT OR IGNORE INTO points_ledger (user_id, source, ref_id, points) VALUES (?1, ?2, ?3, ?4)`)
    .bind(userId, source, refId, XP[source])
    .run()
  return res.meta.changes ? XP[source] : 0
}

export function scoreTest(correct: number[], answers: unknown): { correct: number; total: number; percent: number } {
  const arr = Array.isArray(answers) ? answers : []
  let ok = 0
  correct.forEach((c, i) => {
    if (arr[i] === c) ok++
  })
  const total = correct.length
  return { correct: ok, total, percent: total ? Math.round((ok / total) * 100) : 0 }
}
