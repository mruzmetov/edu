import { Hono } from 'hono'
import type { AppEnv } from '../lib/session'
import { requireRole } from '../lib/session'
import { localized, pickLocale } from '../lib/locale'
import { levelFor } from '../lib/points'
import { achievements, currentStreak, longestStreak, tashkentDay } from '../lib/gamification'
import { DAILY_GOAL_XP, tashkentDayStartUtc } from '../lib/learning'
import { pendingCourses, pendingLabs } from '../lib/notifications'
import { COUNTED_LAB, LAB_DONE, LAB_DONE_AT, doneSql, totalSql } from '../lib/progress'
import { practiceSummary } from '../lib/practice'

export const dashboard = new Hono<AppEnv>()
dashboard.use('*', requireRole())

/** Bugungi faollikni yozadi (kuniga bitta yozuv) */
export function recordActivity(db: D1Database, userId: number) {
  return db.prepare(`INSERT OR IGNORE INTO user_activity (user_id, day) VALUES (?1, ?2)`).bind(userId, tashkentDay()).run()
}

dashboard.get('/', async (c) => {
  const user = c.get('user')!
  const db = c.env.DB
  const locale = pickLocale(c.req.query('lang'))
  const today = tashkentDay()
  c.executionCtx.waitUntil(recordActivity(db, user.id))

  const [xpRow, days, labStats, rank, courses, recent, learn, nextLab, subjects, practice] = await Promise.all([
    db.prepare(`SELECT COALESCE(SUM(points), 0) AS xp FROM points_ledger WHERE user_id = ?1`).bind(user.id).first<{ xp: number }>(),
    db.prepare(`SELECT day FROM user_activity WHERE user_id = ?1 AND day >= date(?2, '-400 days') ORDER BY day`)
      .bind(user.id, today)
      .all<{ day: string }>(),
    db.prepare(
      `SELECT COALESCE(SUM(${LAB_DONE}), 0) AS passed, SUM(CASE WHEN p.best_score = 100 THEN 1 ELSE 0 END) AS perfect, COUNT(p.video_done_at) AS videos
       FROM lab_progress p JOIN labs l ON l.id = p.lab_id WHERE p.user_id = ?1`,
    )
      .bind(user.id)
      .first<{ passed: number; perfect: number | null; videos: number }>(),
    db.prepare(
      `SELECT COUNT(*) + 1 AS r FROM (SELECT user_id, SUM(points) AS s FROM points_ledger GROUP BY user_id)
       WHERE s > (SELECT COALESCE(SUM(points), 0) FROM points_ledger WHERE user_id = ?1)`,
    )
      .bind(user.id)
      .first<{ r: number }>(),
    db.prepare(
      `SELECT c.id, c.slug, c.title_uz, c.title_ru, c.category,
              ${totalSql('c.id')} AS total, ${doneSql('c.id', '?1')} AS done
       FROM enrollments e JOIN courses c ON c.id = e.course_id WHERE e.user_id = ?1 ORDER BY e.created_at DESC LIMIT 12`,
    )
      .bind(user.id)
      .all<Record<string, unknown>>(),
    db.prepare(`SELECT source, ref_id, points, created_at FROM points_ledger WHERE user_id = ?1 ORDER BY id DESC LIMIT 8`)
      .bind(user.id)
      .all(),
    // Kunlik maqsad, takrorlash navbati, sertifikatlar
    db.prepare(
      `SELECT
         (SELECT COALESCE(SUM(points), 0) FROM points_ledger WHERE user_id = ?1 AND created_at >= ?2) AS today_xp,
         (SELECT COUNT(*) FROM review_items r JOIN labs l ON l.id = r.lab_id AND l.is_published = 1
            JOIN lab_progress p ON p.lab_id = r.lab_id AND p.user_id = r.user_id AND p.test_passed_at IS NOT NULL
            WHERE r.user_id = ?1 AND r.due_day <= ?3) AS due_reviews,
         (SELECT COUNT(*) FROM certificates WHERE user_id = ?1 AND revoked_at IS NULL) AS certs,
         (SELECT COUNT(*) FROM points_ledger WHERE user_id = ?1 AND source = 'review_day') AS review_days`,
    )
      .bind(user.id, tashkentDayStartUtc(today), today)
      .first<{ today_xp: number; due_reviews: number; certs: number; review_days: number }>(),
    // "Davom ettirish": yozilgan kurslardagi birinchi tugatilmagan laboratoriya (eng so'nggi faol kurs birinchi)
    db.prepare(
      `SELECT l.id, l.title_uz, l.title_ru, c.slug, c.title_uz AS c_title_uz, c.title_ru AS c_title_ru
       FROM enrollments e JOIN courses c ON c.id = e.course_id AND c.is_published = 1
       JOIN labs l ON l.course_id = c.id
       LEFT JOIN lab_progress p ON p.lab_id = l.id AND p.user_id = e.user_id
       WHERE e.user_id = ?1 AND ${COUNTED_LAB} AND NOT ${LAB_DONE}
       ORDER BY (SELECT MAX(p2.updated_at) FROM lab_progress p2 JOIN labs l2 ON l2.id = p2.lab_id
                 WHERE p2.user_id = e.user_id AND l2.course_id = c.id) DESC NULLS LAST,
                e.created_at DESC, l.sort_order, l.id
       LIMIT 1`,
    )
      .bind(user.id)
      .first<Record<string, unknown>>(),
    // Attestatsiya: foydalanuvchi kamida bitta darsini boshlagan fanlar (sinov testlari natijasi)
    db.prepare(
      `SELECT s.id, s.slug, s.name_uz, s.name_ru, ${totalSql('s.id', 'subject_id')} AS total, ${doneSql('s.id', '?1', 'subject_id')} AS done,
              (SELECT ROUND(AVG(COALESCE(p.best_score, p.practice_best))) FROM labs l JOIN lab_progress p ON p.lab_id = l.id AND p.user_id = ?1
                 WHERE l.subject_id = s.id AND ${COUNTED_LAB} AND COALESCE(p.best_score, p.practice_best) IS NOT NULL) AS avg
       FROM attestation_subjects s
       WHERE s.is_active = 1 AND EXISTS (SELECT 1 FROM labs l JOIN lab_progress p ON p.lab_id = l.id AND p.user_id = ?1 WHERE l.subject_id = s.id AND l.is_published = 1)
       ORDER BY s.sort_order, s.id LIMIT 30`,
    )
      .bind(user.id)
      .all<Record<string, unknown>>(),
    practiceSummary(db, user.id),
  ])

  const dayList = days.results.map((d) => d.day)
  if (!dayList.includes(today)) dayList.push(today)
  const xp = xpRow?.xp ?? 0
  const stats = {
    xp,
    labsPassed: labStats?.passed ?? 0,
    perfectTests: labStats?.perfect ?? 0,
    videos: labStats?.videos ?? 0,
    longestStreak: longestStreak(dayList),
    certificates: learn?.certs ?? 0,
    reviewDays: learn?.review_days ?? 0,
  }

  const base = {
    xp: levelFor(xp),
    streak: { current: currentStreak(dayList, today), longest: stats.longestStreak },
    rank: rank?.r ?? 1,
    labsPassed: stats.labsPassed,
    achievements: achievements(stats),
    activityDays: dayList.slice(-120),
    courses: courses.results.map((r) => ({
      id: r.id,
      slug: r.slug,
      title: localized(r, 'title', locale),
      category: r.category,
      total: r.total,
      done: r.done,
    })),
    recent: recent.results,
    dailyGoal: { xp: learn?.today_xp ?? 0, goal: DAILY_GOAL_XP },
    dueReviews: learn?.due_reviews ?? 0,
    nextLab: nextLab
      ? {
          id: nextLab.id,
          title: localized(nextLab, 'title', locale),
          course: { slug: nextLab.slug, title: localized({ title_uz: nextLab.c_title_uz, title_ru: nextLab.c_title_ru }, 'title', locale) },
        }
      : null,
    // Attestatsiya fanlari bo'yicha natija: nechta sinov testi topshirilgan va o'rtacha ball
    subjects: subjects.results.map((s) => ({ id: s.id, slug: s.slug, name: localized(s, 'name', locale), total: s.total, done: s.done, avg: s.avg ?? null })),
    // Mashq natijalari: haqiqiy aniqlik, tezlik va zaif harflar (hali mashq qilmagan bo'lsa null)
    practice: practice.results > 0 ? practice : null,
  }

  if (user.role === 'student') return c.json({ role: 'student', ...base })

  if (user.role === 'teacher') {
    const { results: teaching } = await db
      .prepare(
        `SELECT c.id, c.slug, c.title_uz, c.title_ru,
                c.is_published, c.review_status, c.review_note,
                (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS students,
                (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id AND e.created_at >= datetime('now', '-7 days')) AS new_week
         FROM courses c WHERE c.teacher_id = ?1 ORDER BY c.created_at DESC`,
      )
      .bind(user.id)
      .all<Record<string, unknown>>()
    return c.json({
      role: 'teacher',
      ...base,
      teaching: teaching.map((r) => ({ id: r.id, slug: r.slug, title: localized(r, 'title', locale), students: r.students, newWeek: r.new_week, published: !!r.is_published, review: r.review_status, reviewNote: r.review_note ?? null })),
    })
  }

  // admin: platforma statistikasi
  const [users, activeToday, active30, newToday, newMonth, enroll30, passed30, certs30] = await db.batch<{ n: number }>([
    db.prepare(`SELECT COUNT(*) AS n FROM users`),
    db.prepare(`SELECT COUNT(*) AS n FROM user_activity WHERE day = ?1`).bind(today),
    db.prepare(`SELECT COUNT(DISTINCT user_id) AS n FROM user_activity WHERE day >= date(?1, '-29 days')`).bind(today),
    db.prepare(`SELECT COUNT(*) AS n FROM users WHERE created_at >= datetime('now', '-1 day')`),
    db.prepare(`SELECT COUNT(*) AS n FROM users WHERE created_at >= datetime('now', '-30 days')`),
    db.prepare(`SELECT COUNT(*) AS n FROM enrollments WHERE created_at >= datetime('now', '-30 days')`),
    db.prepare(
      `SELECT COUNT(*) AS n FROM lab_progress p JOIN labs l ON l.id = p.lab_id
       WHERE (p.test_passed_at >= datetime('now', '-30 days') OR p.practice_done_at >= datetime('now', '-30 days'))
         AND ${LAB_DONE} AND ${LAB_DONE_AT} >= datetime('now', '-30 days')`,
    ),
    db.prepare(`SELECT COUNT(*) AS n FROM certificates WHERE issued_at >= datetime('now', '-30 days')`),
  ])
  const n = (r: D1Result<{ n: number }>) => r.results[0]?.n ?? 0
  const [pending, pendingLabList] = await Promise.all([pendingCourses(db, locale), pendingLabs(db, locale)])
  return c.json({
    role: 'admin',
    ...base,
    // O'qituvchilar yaratgan, tasdiq kutayotgan kurslar
    pending: pending.map((p) => ({ id: p.id, title: p.title, teacher: p.teacher, labs: p.labs })),
    // E'lon qilingan kurslarga qo'shilgan, tasdiq kutayotgan darslar
    pendingLabs: pendingLabList.map((l) => ({ id: l.id, title: l.title, course: l.course, teacher: l.teacher })),
    platform: {
      users: n(users),
      activeToday: n(activeToday),
      active30: n(active30),
      newToday: n(newToday),
      newMonth: n(newMonth),
      enrollments30: n(enroll30),
      labsPassed30: n(passed30),
      certificates30: n(certs30),
    },
  })
})
