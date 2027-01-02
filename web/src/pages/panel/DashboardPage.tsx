import { Link } from 'react-router-dom'
import { MyCertificates } from '../../components/cert/MyCertificates'
import { WeakLetters } from '../../components/practice/WeakLetters'
import type { LanguageId } from '../../../../shared/languages'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../lib/auth'
import { useApi } from '../../lib/useApi'
import { PanelPageHeader } from '../../components/layout/PanelPageHeader'
import { Icon, type IconName } from '../../components/icons/Icon'
import { LevelRing } from '../../components/panel/LevelRing'
import { formatNumber } from '../../components/panel/format'
import { fullDay, todayKey } from '../../lib/dates'
import { ButtonLink, Card, CardHeader, EmptyState, ErrorNote, ProgressBar, Skeleton, StatCard, cx } from '../../components/ui'
import { goalRatio } from '../../lib/learning'

interface Dash {
  role: 'student' | 'teacher' | 'admin'
  xp: { level: number; into: number; next: number; total: number }
  streak: { current: number; longest: number }
  rank: number
  labsPassed: number
  achievements: { id: string; icon: string; earned: boolean }[]
  courses: { id: number; slug: string; title: string; category: string; total: number; done: number }[]
  recent: { source: string; points: number; created_at: string }[]
  /** Attestatsiya: boshlangan fanlar bo'yicha topshirilgan sinov testlari */
  subjects?: { id: number; slug: string; name: string; total: number; done: number; avg: number | null }[]
  /** Mashq darslari natijasi va zaif harflar (mashq qilmagan bo'lsa null) */
  practice?: { lang: LanguageId; languages: LanguageId[]; results: number; accuracy: number | null; wpm: number | null; weak: { letter: string; accuracy: number; count: number }[] } | null
  teaching?: { id: number; slug: string; title: string; students: number; newWeek: number; published: boolean; review: string | null }[]
  platform?: Record<string, number>
  /** Faqat admin: o'qituvchilar yaratgan, tasdiq kutayotgan kurslar */
  pending?: { id: number; title: string; teacher: string; labs: number }[]
  dailyGoal: { xp: number; goal: number }
  dueReviews: number
  nextLab: { id: number; title: string; course: { slug: string; title: string } } | null
  /** E'lon qilingan kurslarga qo'shilgan, tasdiq kutayotgan darslar */
  pendingLabs?: { id: number; title: string; course: string; teacher: string }[]
}

/** Platforma ko'rsatkichlari uchun ikonka va rang */
const PLATFORM_META: Record<string, { icon: IconName; tone: 'brand' | 'amber' | 'rose' | 'success' }> = {
  users: { icon: 'users', tone: 'brand' },
  activeToday: { icon: 'bolt', tone: 'amber' },
  active30: { icon: 'trend', tone: 'success' },
  newToday: { icon: 'user', tone: 'rose' },
  newMonth: { icon: 'sparkle', tone: 'brand' },
  enrollments30: { icon: 'book', tone: 'amber' },
  labsPassed30: { icon: 'flask', tone: 'success' },
  certificates30: { icon: 'award', tone: 'rose' },
}

const SOURCE_ICONS: Record<string, IconName> = { lab_video: 'play', lab_slides: 'slides', lab_test: 'test', lab_sim: 'monitor', lab_practice: 'keyboard', review_day: 'target' }

function DashSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <Skeleton className="h-56 rounded-3xl" />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-32 rounded-3xl" />
        ))}
      </div>
      <Skeleton className="h-72 rounded-3xl" />
    </div>
  )
}

export function DashboardPage() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const { data, error } = useApi<Dash>(`/dashboard?lang=${i18n.language}`)
  if (!user) return null

  const lang = i18n.language
  // O'quv bloklari (XP, seriya, nishonlar, kurslarim) o'quvchiga doim; admin va o'qituvchiga faqat o'zi ham o'qiyotgan bo'lsa
  const learner = user.role === 'student' || (!!data && (data.courses.length > 0 || data.xp.total > 0))
  const today = fullDay(todayKey(), lang)

  return (
    <section className="space-y-8 px-5 py-8 lg:px-10">
      <PanelPageHeader
        eyebrow={t(`user.roles.${user.role}`)}
        title={t('dashboard.greeting', { name: user.firstName })}
        subtitle={<span className="block first-letter:uppercase">{today}</span>}
        actions={
          <>
            <ButtonLink to="/kalendar" variant="outline">
              <Icon name="calendar" className="size-4" />
              {t('nav.calendar')}
            </ButtonLink>
            {user.role === 'student' ? (
              <ButtonLink to="/kurslar">
                <Icon name="book" className="size-4" />
                {t('dashboard.browse')}
              </ButtonLink>
            ) : (
              <ButtonLink to={user.role === 'admin' ? '/admin/kurslar' : '/oqituvchi/kurslar'}>
                <Icon name="layers" className="size-4" />
                {t('adminUi.teach.manage')}
              </ButtonLink>
            )}
          </>
        }
      />

      {!data ? (
        error ? (
          <ErrorNote>{t('errors.unknown')}</ErrorNote>
        ) : (
          <DashSkeleton />
        )
      ) : (
        <>
          {data.platform && (
            <section aria-labelledby="dash-platform">
              <div className="mb-4">
                <h2 id="dash-platform" className="text-lg font-bold text-ink-100">
                  {t('dashboard.platform')}
                </h2>
                <p className="text-sm text-ink-500">{t('learnUi.dashboard.platformHint')}</p>
              </div>
              <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-7">
                {Object.entries(data.platform).map(([k, v]) => {
                  const meta = PLATFORM_META[k] ?? { icon: 'trend' as const, tone: 'brand' as const }
                  return <StatCard key={k} icon={meta.icon} tone={meta.tone} label={t(`dashboard.stats.${k}`)} value={formatNumber(v, lang)} />
                })}
              </div>
            </section>
          )}

          {data.pending && (
            <Card data-reveal="soft">
              <CardHeader
                title={t('learnUi.dashboard.pendingTitle')}
                subtitle={t('learnUi.dashboard.pendingHint')}
                action={
                  data.pending.length > 0 || data.pendingLabs?.length ? (
                    <ButtonLink to={data.pending.length > 0 ? '/admin/kurslar' : '/admin/laboratoriyalar'} variant="outline" size="sm">
                      {t('learnUi.dashboard.pendingReview')}
                      <Icon name="arrowRight" className="size-3.5" />
                    </ButtonLink>
                  ) : undefined
                }
              />
              {data.pending.length === 0 && !data.pendingLabs?.length ? (
                <p className="rounded-2xl bg-ink-800 px-4 py-5 text-center text-sm text-ink-500">{t('learnUi.dashboard.pendingNone')}</p>
              ) : (
                <ul className="divide-y divide-ink-700">
                  {data.pending.map((p) => (
                    <li key={p.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                      <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-sand-300/50 text-sand-700">
                        <Icon name="layers" className="size-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-ink-100">{p.title}</span>
                        <span className="block truncate text-xs text-ink-500">
                          {p.teacher} · {t('courses.labs', { count: p.labs })}
                        </span>
                      </span>
                    </li>
                  ))}
                  {data.pendingLabs?.map((l) => (
                    <li key={`lab-${l.id}`} className="py-3 first:pt-0 last:pb-0">
                      <Link to={`/admin/laboratoriyalar/${l.id}`} className="flex items-center gap-3 rounded-2xl hover:text-brand-700">
                        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-sand-300/50 text-sand-700">
                          <Icon name="flask" className="size-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold text-ink-100">{l.title}</span>
                          <span className="block truncate text-xs text-ink-500">
                            {t('learnUi.dashboard.pendingLab')} · {l.course}
                            {l.teacher && <> · {l.teacher}</>}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          {data.teaching && (
            <Card data-reveal="soft">
              <CardHeader
                title={t('dashboard.teaching')}
                subtitle={t('learnUi.dashboard.teachingHint')}
              />
              {data.teaching.length === 0 ? (
                <EmptyState
                  icon="users"
                  title={t('dashboard.noTeaching')}
                  action={
                    <ButtonLink to="/oqituvchi/kurslar">
                      <Icon name="plus" className="size-4" />
                      {t('adminUi.teach.createCourse')}
                    </ButtonLink>
                  }
                />
              ) : (
                <div className="-mx-5 overflow-x-auto sm:-mx-6">
                  <table className="w-full min-w-[32rem] text-sm">
                    <thead>
                      <tr className="border-b border-ink-700 text-left text-xs font-semibold text-ink-500 uppercase">
                        <th scope="col" className="px-5 py-3 sm:px-6">
                          {t('learnUi.dashboard.course')}
                        </th>
                        <th scope="col" className="px-3 py-3 text-right">
                          {t('dashboard.students')}
                        </th>
                        <th scope="col" className="px-3 py-3 text-right">
                          {t('dashboard.newWeek')}
                        </th>
                        <th scope="col" className="px-5 py-3 sm:px-6">
                          <span className="sr-only">{t('learnUi.dashboard.openCourse')}</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.teaching.map((c) => (
                        <tr key={c.id} className="border-b border-ink-700 last:border-0 hover:bg-ink-950">
                          <td className="px-5 py-3.5 sm:px-6">
                            <span className="flex items-center gap-3">
                              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                                <Icon name="book" className="size-4" />
                              </span>
                              <span className="min-w-0">
                                <span className="block font-semibold text-ink-100">{c.title}</span>
                                {!c.published && <span className="block text-xs text-sand-700">{t(`adminUi.review.states.${c.review === 'review' || c.review === 'returned' ? c.review : 'draft'}`)}</span>}
                              </span>
                            </span>
                          </td>
                          <td className="px-3 py-3.5 text-right font-bold tabular-nums">
                            {/* Kim nimani o'tgani: kurs o'quvchilari faolligi */}
                            <Link to={`/oqituvchi/kurslar/${c.id}/oquvchilar`} className="rounded-full px-2 py-1 text-ink-100 hover:bg-brand-50 hover:text-brand-700" aria-label={t('adminUi.students.openFor', { name: c.title, count: c.students })}>
                              {formatNumber(c.students, lang)}
                            </Link>
                          </td>
                          <td className="px-3 py-3.5 text-right">
                            <span className="inline-flex rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-xs font-bold text-emerald-800 tabular-nums">+{c.newWeek}</span>
                          </td>
                          <td className="px-5 py-3.5 text-right sm:px-6">
                            <Link to={`/kurslar/${c.slug}`} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700">
                              {t('courses.open')}
                              <Icon name="chevronRight" className="size-4" />
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          )}

          {learner && (
            <>
          <Hero data={data} />

          <TodayRow data={data} />

          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <StatCard
              icon="bolt"
              tone="amber"
              label={t('dashboard.streak')}
              value={t('dashboard.days', { count: data.streak.current })}
              hint={t('dashboard.longest', { count: data.streak.longest })}
            />
            <Link to="/reyting" className="block rounded-3xl transition hover:ring-2 hover:ring-brand-300" aria-label={`${t('dashboard.rank')} #${data.rank} · ${t('dashboard.leaderboardLink')}`}>
              <StatCard icon="trend" tone="brand" label={t('dashboard.rank')} value={`#${data.rank}`} hint={`${t('dashboard.leaderboardLink')} →`} className="h-full" />
            </Link>
            <StatCard icon="flask" tone="success" label={t('dashboard.labsPassed')} value={data.labsPassed} hint={t('learnUi.dashboard.labsHint')} />
            <StatCard
              icon="award"
              tone="rose"
              label={t('dashboard.badges')}
              value={`${data.achievements.filter((a) => a.earned).length}/${data.achievements.length}`}
              hint={t('learnUi.dashboard.badgesHint')}
            />
          </div>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Card data-reveal="soft">
              <CardHeader title={t('dashboard.myCourses')} subtitle={t('learnUi.dashboard.coursesHint')} />
              {data.courses.length === 0 ? (
                <EmptyState
                  icon="book"
                  title={t('dashboard.noCourses')}
                  action={
                    <ButtonLink to="/kurslar" variant="soft">
                      {t('dashboard.browse')}
                      <Icon name="arrowRight" className="size-4" />
                    </ButtonLink>
                  }
                />
              ) : (
                <ul className="divide-y divide-ink-700">
                  {data.courses.map((c) => {
                    const pct = c.total ? Math.round((c.done / c.total) * 100) : 0
                    const finished = c.total > 0 && c.done >= c.total
                    return (
                      <li key={c.id} className="flex flex-col gap-4 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
                        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600">
                          <Icon name={finished ? 'award' : 'book'} className="size-6" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-bold tracking-wide text-teal-700 uppercase">{c.category}</p>
                          <Link to={`/kurslar/${c.slug}`} className="mt-0.5 block font-bold text-ink-100 hover:text-brand-700">
                            {c.title}
                          </Link>
                          <ProgressBar value={pct} label={c.title} className="mt-2.5" />
                          <p className="mt-1 text-xs text-ink-500">
                            {c.total > 0 ? t('dashboard.progress', { done: c.done, total: c.total }) : t('learnUi.dashboard.noTests')}
                            {finished && <span className="ml-2 font-semibold text-emerald-700">· {t('learnUi.dashboard.completed')}</span>}
                          </p>
                        </div>
                        <ButtonLink to={`/kurslar/${c.slug}`} variant={finished ? 'outline' : 'soft'} size="sm" className="self-start sm:self-center">
                          {finished ? t('learnUi.dashboard.review') : t('learnUi.dashboard.continue')}
                          <Icon name="arrowRight" className="size-3.5" />
                        </ButtonLink>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>

            <div className="space-y-6">
              <MyCertificates />
              {data.practice && (
                <Card data-reveal="soft">
                  <CardHeader title={t('practice.card.title')} subtitle={`${data.practice.lang !== 'uz-new' || data.practice.languages.length > 1 ? `${t(`practice.languages.${data.practice.lang}`)} · ` : ''}${t('practice.card.hint', { count: data.practice.results })}`} />
                  <dl className="grid grid-cols-2 gap-2">
                    <div className="rounded-2xl bg-ink-800 p-3">
                      <dt className="text-xs font-semibold text-ink-500">{t('practice.result.accuracy')}</dt>
                      <dd className="mt-1 text-lg font-extrabold text-ink-100 tabular-nums">{data.practice.accuracy}%</dd>
                    </div>
                    <div className="rounded-2xl bg-ink-800 p-3">
                      <dt className="text-xs font-semibold text-ink-500">{t('practice.speed')}</dt>
                      <dd className="mt-1 text-lg font-extrabold text-ink-100 tabular-nums">{data.practice.wpm ?? '—'}</dd>
                    </div>
                  </dl>
                  {data.practice.weak.length > 0 ? (
                    <>
                      <h3 className="mt-4 text-sm font-bold text-ink-100">{t('practice.card.weak')}</h3>
                      <WeakLetters items={data.practice.weak} className="mt-2" />
                    </>
                  ) : (
                    <p className="mt-4 text-sm text-ink-300">{t('practice.card.none')}</p>
                  )}
                  <ButtonLink to="/mashq/zaif-harflar" variant="soft" block className="mt-4">
                    <Icon name="keyboard" className="size-4" />
                    {data.practice.weak.length > 0 ? t('practice.card.action') : t('practice.card.actionNone')}
                  </ButtonLink>
                </Card>
              )}
              {data.subjects && data.subjects.length > 0 && (
                <Card data-reveal="soft">
                  <CardHeader
                    title={t('learnUi.dashboard.attestation')}
                    subtitle={t('learnUi.dashboard.attestationHint')}
                    action={
                      <Link to="/attestatsiya" className="shrink-0 text-xs font-semibold whitespace-nowrap text-brand-700 hover:underline">
                        {t('learnUi.dashboard.attestationAll')}
                      </Link>
                    }
                  />
                  <ul className="space-y-4">
                    {data.subjects.map((s) => (
                      <li key={s.id}>
                        <Link to={`/attestatsiya/${s.slug}`} className="block text-sm font-bold text-ink-100 hover:text-brand-700">
                          {s.name}
                        </Link>
                        <ProgressBar value={s.total ? Math.round((s.done / s.total) * 100) : 0} label={s.name} className="mt-2" />
                        <p className="mt-1 text-xs text-ink-500 tabular-nums">
                          {t('dashboard.progress', { done: s.done, total: s.total })}
                          {s.avg != null && <> · {t('learnUi.dashboard.attestationAvg', { avg: s.avg })}</>}
                        </p>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
              <Card data-reveal="soft">
                <CardHeader title={t('dashboard.recent')} subtitle={t('learnUi.dashboard.recentHint')} />
                {data.recent.length === 0 ? (
                  <p className="rounded-2xl bg-ink-800 px-4 py-5 text-center text-sm text-ink-500">{t('learnUi.dashboard.noRecent')}</p>
                ) : (
                  <ul className="space-y-2">
                    {data.recent.map((r, i) => (
                      <li key={i} className="flex items-center gap-3 rounded-2xl px-2 py-2 hover:bg-ink-950">
                        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-ink-800 text-brand-600">
                          <Icon name={SOURCE_ICONS[r.source] ?? 'sparkle'} className="size-4" />
                        </span>
                        <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink-100">{t(`dashboard.sources.${r.source}`)}</span>
                        <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-700 tabular-nums">+{r.points} XP</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card data-reveal="soft">
                <CardHeader
                  title={t('dashboard.badges')}
                  action={
                    <span className="text-xs font-semibold text-ink-500">
                      {t('learnUi.dashboard.badgesEarned', { earned: data.achievements.filter((a) => a.earned).length, total: data.achievements.length })}
                    </span>
                  }
                />
                <ul className="grid grid-cols-3 gap-2">
                  {data.achievements.map((a) => (
                    <li
                      key={a.id}
                      title={a.earned ? t(`dashboard.ach.${a.id}`) : `${t(`dashboard.ach.${a.id}`)} · ${t('learnUi.dashboard.locked')}`}
                      className={cx(
                        'flex flex-col items-center gap-1.5 rounded-2xl border px-2 py-3 text-center',
                        a.earned ? 'border-brand-200 bg-brand-50' : 'border-dashed border-ink-700 bg-ink-950',
                      )}
                    >
                      <span aria-hidden="true" className={cx('text-2xl', !a.earned && 'opacity-35 grayscale')}>
                        {a.icon}
                      </span>
                      <span className={cx('text-[11px] leading-tight font-semibold', a.earned ? 'text-ink-100' : 'text-ink-500')}>{t(`dashboard.ach.${a.id}`)}</span>
                      {!a.earned && <span className="sr-only">{t('learnUi.dashboard.locked')}</span>}
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          </div>
            </>
          )}
        </>
      )}
    </section>
  )
}

/** To'q ko'k "brifing" kartochkasi: daraja halqasi, jami XP, keyingi darajagacha jarayon va davom ettirish taklifi */
function Hero({ data }: { data: Dash }) {
  const { t, i18n } = useTranslation()
  const { xp } = data
  const ratio = xp.next > 0 ? xp.into / xp.next : 0
  // Server tanlagan keyingi laboratoriya (eng so'nggi faol kurs) ustun, aks holda birinchi tugatilmagan kurs
  const nextCourse = (data.nextLab && data.courses.find((c) => c.slug === data.nextLab!.course.slug)) || data.courses.find((c) => c.total > 0 && c.done < c.total)
  const nextLab = data.nextLab && nextCourse?.slug === data.nextLab.course.slug ? data.nextLab : null

  return (
    <section aria-labelledby="dash-points" data-reveal="soft" className="bg-brand-gradient relative overflow-hidden rounded-3xl p-6 text-white shadow-pop sm:p-8">
      <div className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-teal-200/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-28 left-1/3 size-72 rounded-full bg-sky-300/20 blur-3xl" />

      <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-center">
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-white/70 uppercase">{t('learnUi.dashboard.heroEyebrow')}</p>
          <h2 id="dash-points" className="mt-1 text-xl font-extrabold">
            {t('dashboard.pointsTitle')}
          </h2>
          <div className="mt-6 flex flex-wrap items-center gap-6">
            <LevelRing value={ratio} level={xp.level} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white/75">{t('learnUi.dashboard.totalXp')}</p>
              <p className="text-4xl font-extrabold tracking-tight tabular-nums">{formatNumber(xp.total, i18n.language)} XP</p>
              <p className="mt-1 text-sm text-white/80">
                {t('dashboard.level', { level: xp.level })} · {t('dashboard.xpToNext', { n: xp.next - xp.into })}
              </p>
              <div
                className="mt-4 h-2 max-w-md overflow-hidden rounded-full bg-white/20"
                role="progressbar"
                aria-label={t('learnUi.dashboard.levelProgress')}
                aria-valuemin={0}
                aria-valuemax={xp.next}
                aria-valuenow={xp.into}
              >
                <div className="h-full rounded-full bg-gradient-to-r from-sand-300 to-teal-200" style={{ width: `${Math.round(Math.min(1, Math.max(0, ratio)) * 100)}%` }} />
              </div>
              <p className="mt-1.5 text-xs text-white/70 tabular-nums">
                {xp.into} / {xp.next} XP
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-3xl bg-white/10 p-5 ring-1 ring-white/15 backdrop-blur-sm">
          {nextCourse ? (
            <>
              <p className="text-xs font-bold tracking-wide text-white/70 uppercase">{t('learnUi.dashboard.continue')}</p>
              <p className="mt-1 font-bold">{nextCourse.title}</p>
              {nextLab && <p className="mt-0.5 text-sm text-white/80">▶ {nextLab.title}</p>}
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/20" aria-hidden="true">
                <div className="h-full rounded-full bg-white" style={{ width: `${Math.round((nextCourse.done / nextCourse.total) * 100)}%` }} />
              </div>
              <p className="mt-1.5 text-xs text-white/75">{t('dashboard.progress', { done: nextCourse.done, total: nextCourse.total })}</p>
              <ButtonLink to={nextLab ? `/lab/${nextLab.id}` : `/kurslar/${nextCourse.slug}`} variant="light" size="sm" className="mt-4">
                {t('learnUi.dashboard.continue')}
                <Icon name="arrowRight" className="size-3.5" />
              </ButtonLink>
            </>
          ) : (
            <>
              <span className="grid size-10 place-items-center rounded-2xl bg-white/15">
                <Icon name="sparkle" className="size-5 text-sand-300" />
              </span>
              <p className="mt-3 text-sm text-white/85">{data.courses.length === 0 ? t('dashboard.noCourses') : t('learnUi.dashboard.completed')}</p>
              <ButtonLink to="/kurslar" variant="light" size="sm" className="mt-4">
                {t('dashboard.browse')}
                <Icon name="arrowRight" className="size-3.5" />
              </ButtonLink>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
/** "Bugun nima qilaman?": kunlik XP maqsadi va oraliqli takrorlash navbati (Duolingo / Khan Academy uslubida) */
function TodayRow({ data }: { data: Dash }) {
  const { t } = useTranslation()
  const ratio = goalRatio(data.dailyGoal.xp, data.dailyGoal.goal)
  const done = ratio >= 1
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card className="flex items-center gap-5">
        <span className={cx('grid size-14 shrink-0 place-items-center rounded-2xl', done ? 'bg-emerald-500/12 text-emerald-700' : 'bg-sand-300/45 text-sand-700')}>
          <Icon name={done ? 'checkCircle' : 'target'} className="size-7" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold tracking-wide text-ink-500 uppercase">{t('dashboard.dailyGoal')}</p>
          <p className="mt-0.5 text-2xl font-extrabold text-ink-100 tabular-nums">
            {data.dailyGoal.xp} / {data.dailyGoal.goal} XP
          </p>
          <ProgressBar value={Math.round(ratio * 100)} label={t('dashboard.dailyGoal')} className="mt-2" />
          <p className="mt-1.5 text-xs text-ink-500">
            {done ? t('dashboard.dailyGoalDone') : t('dashboard.dailyGoalLeft', { n: data.dailyGoal.goal - data.dailyGoal.xp })}
          </p>
        </div>
      </Card>
      <Card className="flex items-center gap-5">
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600">
          <Icon name="bolt" className="size-7" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold tracking-wide text-ink-500 uppercase">{t('dashboard.reviewTitle')}</p>
          {data.dueReviews > 0 ? (
            <>
              <p className="mt-0.5 font-bold text-ink-100">{t('dashboard.reviewDue', { n: data.dueReviews })}</p>
              <ButtonLink to="/takrorlash" size="sm" className="mt-3">
                {t('dashboard.reviewStart')}
                <Icon name="arrowRight" className="size-3.5" />
              </ButtonLink>
            </>
          ) : (
            <p className="mt-1 text-sm text-ink-300">{t('dashboard.reviewNone')}</p>
          )}
        </div>
      </Card>
    </div>
  )
}
