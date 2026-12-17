import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../lib/auth'
import { useApi } from '../lib/useApi'
import { goalRatio } from '../lib/learning'

interface Dash {
  role: 'student' | 'teacher' | 'admin'
  xp: { level: number; into: number; next: number; total: number }
  streak: { current: number; longest: number }
  rank: number
  labsPassed: number
  achievements: { id: string; icon: string; earned: boolean }[]
  courses: { id: number; slug: string; title: string; category: string; total: number; done: number }[]
  recent: { source: string; points: number; created_at: string }[]
  teaching?: { id: number; slug: string; title: string; students: number; newWeek: number }[]
  platform?: Record<string, number>
  dailyGoal: { xp: number; goal: number }
  dueReviews: number
  certificates: number
  nextLab: { id: number; title: string; course: { slug: string; title: string } } | null
}

interface MyCert {
  code: string
  issuedAt: string
  course: { slug: string; title: string }
}

/** Uchta "bugun nima qilaman?" kartasi: kunlik maqsad, davom ettirish, takrorlash */
function TodayCards({ data }: { data: Dash }) {
  const { t } = useTranslation()
  const ratio = goalRatio(data.dailyGoal.xp, data.dailyGoal.goal)
  const done = ratio >= 1
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <div className="rounded-3xl border border-ink-100/10 bg-ink-900 p-5">
        <p className="text-xs font-semibold text-ink-500 uppercase">🎯 {t('dashboard.dailyGoal')}</p>
        <p className="mt-2 text-2xl font-extrabold text-ink-100">
          {Math.min(data.dailyGoal.xp, 9999)} / {data.dailyGoal.goal} XP
        </p>
        <div
          className="mt-3 h-2 overflow-hidden rounded-full bg-ink-100/10"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={data.dailyGoal.goal}
          aria-valuenow={Math.min(data.dailyGoal.xp, data.dailyGoal.goal)}
        >
          <div className={`h-full rounded-full ${done ? 'bg-emerald-500' : 'bg-gradient-to-r from-rose-500 to-brand-500'}`} style={{ width: `${ratio * 100}%` }} />
        </div>
        <p className="mt-2 text-xs text-ink-500">
          {done ? t('dashboard.dailyGoalDone') : t('dashboard.dailyGoalLeft', { n: data.dailyGoal.goal - data.dailyGoal.xp })}
        </p>
      </div>

      <div className="rounded-3xl bg-gradient-to-br from-brand-500 to-brand-700 p-5 text-white shadow-lg shadow-brand-500/20">
        <p className="text-xs font-semibold uppercase opacity-80">▶ {t('dashboard.continue')}</p>
        {data.nextLab ? (
          <>
            <p className="mt-2 line-clamp-2 text-lg font-bold">{data.nextLab.title}</p>
            <p className="text-xs opacity-80">{data.nextLab.course.title}</p>
            <Link to={`/lab/${data.nextLab.id}`} className="mt-3 inline-block rounded-full bg-white px-4 py-2 text-sm font-bold text-brand-700 hover:bg-brand-50">
              {t('dashboard.continue')} →
            </Link>
          </>
        ) : (
          <>
            <p className="mt-2 text-sm opacity-90">{data.courses.length ? t('dashboard.allDone') : t('dashboard.noCourses')}</p>
            <Link to="/kurslar" className="mt-3 inline-block rounded-full bg-white px-4 py-2 text-sm font-bold text-brand-700 hover:bg-brand-50">
              {t('dashboard.browse')} →
            </Link>
          </>
        )}
      </div>

      <div className="rounded-3xl border border-ink-100/10 bg-ink-900 p-5">
        <p className="text-xs font-semibold text-ink-500 uppercase">🧠 {t('dashboard.reviewTitle')}</p>
        {data.dueReviews > 0 ? (
          <>
            <p className="mt-2 text-lg font-bold text-ink-100">{t('dashboard.reviewDue', { n: data.dueReviews })}</p>
            <Link to="/takrorlash" className="mt-3 inline-block rounded-full bg-brand-500 px-4 py-2 text-sm font-bold text-white hover:bg-brand-400">
              {t('dashboard.reviewStart')}
            </Link>
          </>
        ) : (
          <p className="mt-2 text-sm text-ink-300">{t('dashboard.reviewNone')}</p>
        )}
      </div>
    </div>
  )
}

function LevelRing({ value, level }: { value: number; level: number }) {
  const r = 42
  const c = 2 * Math.PI * r
  return (
    <svg viewBox="0 0 100 100" className="size-28 shrink-0" aria-hidden="true">
      <circle cx="50" cy="50" r={r} fill="none" stroke="currentColor" strokeWidth="8" className="text-ink-100/10" />
      <circle
        cx="50"
        cy="50"
        r={r}
        fill="none"
        stroke="url(#ring)"
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - value)}
        transform="rotate(-90 50 50)"
      />
      <defs>
        <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#DD87AD" />
          <stop offset="1" stopColor="#5154DA" />
        </linearGradient>
      </defs>
      <text x="50" y="47" textAnchor="middle" className="fill-ink-100 text-[22px] font-extrabold">
        {level}
      </text>
      <text x="50" y="64" textAnchor="middle" className="fill-ink-300 text-[9px] font-semibold tracking-widest uppercase">
        LVL
      </text>
    </svg>
  )
}

function Stat({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="rounded-2xl bg-ink-950/60 p-4">
      <p className="text-xs font-semibold text-ink-500 uppercase">{label}</p>
      <p className="mt-1 text-2xl font-extrabold text-ink-100">{value}</p>
      {sub && <p className="text-xs text-ink-500">{sub}</p>}
    </div>
  )
}

export function DashboardPage() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const { data } = useApi<Dash>(`/dashboard?lang=${i18n.language}`)
  const { data: certs } = useApi<{ data: MyCert[] }>(data && data.certificates > 0 ? `/certificates?lang=${i18n.language}` : null)
  if (!user) return null

  return (
    <section className="space-y-8 px-5 py-8 lg:px-10">
      <div>
        <span className="rounded-full bg-brand-500/15 px-3 py-1 text-xs font-bold tracking-wide text-brand-600 uppercase">
          {t(`user.roles.${user.role}`)}
        </span>
        <h1 className="mt-4 text-4xl font-extrabold text-ink-100">{t('dashboard.greeting', { name: user.firstName })}</h1>
      </div>

      {!data ? (
        <div className="h-56 animate-pulse rounded-3xl bg-ink-900" />
      ) : (
        <>
          <TodayCards data={data} />

          {data.platform && (
            <section>
              <h2 className="text-lg font-bold text-ink-100">{t('dashboard.platform')}</h2>
              <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
                {Object.entries(data.platform).map(([k, v]) => (
                  <div key={k} className="rounded-2xl border border-ink-100/10 bg-ink-900 p-4">
                    <p className="text-2xl font-extrabold text-ink-100">{v.toLocaleString('uz-UZ')}</p>
                    <p className="mt-1 text-xs text-ink-300">{t(`dashboard.stats.${k}`)}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {data.teaching && (
            <section>
              <h2 className="text-lg font-bold text-ink-100">{t('dashboard.teaching')}</h2>
              {data.teaching.length === 0 ? (
                <p className="mt-3 text-sm text-ink-500">{t('dashboard.noTeaching')}</p>
              ) : (
                <ul className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {data.teaching.map((c) => (
                    <li key={c.id} className="rounded-2xl border border-ink-100/10 bg-ink-900 p-5">
                      <Link to={`/kurslar/${c.slug}`} className="font-bold text-ink-100 hover:text-brand-600">
                        {c.title}
                      </Link>
                      <div className="mt-3 flex gap-6 text-sm">
                        <span className="text-ink-300">
                          {t('dashboard.students')}: <b className="text-ink-100">{c.students}</b>
                        </span>
                        <span className="text-ink-300">
                          {t('dashboard.newWeek')}: <b className="text-emerald-700">+{c.newWeek}</b>
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <section className="rounded-3xl border border-ink-100/10 bg-gradient-to-br from-ink-800 to-ink-900 p-6">
            <h2 className="text-lg font-bold text-ink-100">{t('dashboard.pointsTitle')}</h2>
            <div className="mt-5 flex flex-col gap-6 lg:flex-row lg:items-center">
              <div className="flex items-center gap-5">
                <LevelRing value={data.xp.into / data.xp.next} level={data.xp.level} />
                <div>
                  <p className="text-3xl font-extrabold text-ink-100">{data.xp.total.toLocaleString('uz-UZ')} XP</p>
                  <p className="text-sm text-ink-300">{t('dashboard.xpToNext', { n: data.xp.next - data.xp.into })}</p>
                </div>
              </div>
              <div className="grid flex-1 grid-cols-3 gap-3">
                <Stat label={`🔥 ${t('dashboard.streak')}`} value={t('dashboard.days', { count: data.streak.current })} sub={t('dashboard.longest', { count: data.streak.longest })} />
                <Link to="/reyting" className="block rounded-2xl transition hover:ring-2 hover:ring-brand-400/40" title={t('dashboard.leaderboardLink')}>
                  <Stat label={t('dashboard.rank')} value={`#${data.rank}`} sub={`${t('dashboard.leaderboardLink')} →`} />
                </Link>
                <Stat label={t('dashboard.labsPassed')} value={data.labsPassed} />
              </div>
            </div>
            <h3 className="mt-6 text-xs font-semibold text-ink-500 uppercase">{t('dashboard.badges')}</h3>
            <ul className="mt-3 flex flex-wrap gap-2">
              {data.achievements.map((a) => (
                <li
                  key={a.id}
                  title={t(`dashboard.ach.${a.id}`)}
                  className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                    a.earned ? 'border-brand-400/50 bg-brand-500/15 text-ink-100' : 'border-ink-100/10 text-ink-500 grayscale'
                  }`}
                >
                  <span aria-hidden="true" className={a.earned ? '' : 'opacity-40'}>
                    {a.icon}
                  </span>
                  {t(`dashboard.ach.${a.id}`)}
                </li>
              ))}
            </ul>
          </section>

          <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
            <section>
              <h2 className="text-lg font-bold text-ink-100">{t('dashboard.myCourses')}</h2>
              {data.courses.length === 0 ? (
                <p className="mt-3 text-sm text-ink-500">
                  {t('dashboard.noCourses')}{' '}
                  <Link to="/kurslar" className="font-semibold text-brand-600 hover:underline">
                    {t('dashboard.browse')} →
                  </Link>
                </p>
              ) : (
                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {data.courses.map((c) => {
                    const pct = c.total ? Math.round((c.done / c.total) * 100) : 0
                    return (
                      <li key={c.id}>
                        <Link to={`/kurslar/${c.slug}`} className="block rounded-2xl border border-ink-100/10 bg-ink-900 p-5 hover:border-brand-400/60">
                          <p className="text-[11px] font-bold text-brand-600 uppercase">{c.category}</p>
                          <p className="mt-1 font-bold text-ink-100">{c.title}</p>
                          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-ink-100/10">
                            <div className="h-full rounded-full bg-brand-500" style={{ width: `${pct}%` }} />
                          </div>
                          <p className="mt-2 text-xs text-ink-500">{t('dashboard.progress', { done: c.done, total: c.total })}</p>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
            <section>
              {certs && certs.data.length > 0 && (
                <div className="mb-6">
                  <h2 className="text-lg font-bold text-ink-100">🎓 {t('dashboard.certificates')}</h2>
                  <ul className="mt-4 space-y-2">
                    {certs.data.map((c) => (
                      <li key={c.code}>
                        <Link
                          to={`/sertifikat/${c.code}`}
                          className="block rounded-xl border border-brand-400/30 bg-gradient-to-r from-lavender-300/40 to-rose-300/30 px-4 py-3 hover:border-brand-400"
                        >
                          <span className="block text-sm font-bold text-ink-100">{c.course.title}</span>
                          <span className="font-mono text-xs text-ink-500">{c.code}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <h2 className="text-lg font-bold text-ink-100">{t('dashboard.recent')}</h2>
              <ul className="mt-4 space-y-2">
                {data.recent.map((r, i) => (
                  <li key={i} className="flex items-center justify-between rounded-xl bg-ink-900 px-4 py-2.5 text-sm">
                    <span className="text-ink-100">{t(`dashboard.sources.${r.source}`)}</span>
                    <span className="font-bold text-brand-600">+{r.points} XP</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}
    </section>
  )
}
