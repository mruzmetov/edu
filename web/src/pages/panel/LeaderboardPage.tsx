import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useApi } from '../../lib/useApi'
import { timeLeft } from '../../lib/learning'
import { PanelPageHeader } from '../../components/layout/PanelPageHeader'
import { Icon } from '../../components/icons/Icon'
import { formatNumber } from '../../components/panel/format'
import { Badge, Card, EmptyState, ErrorNote, Skeleton, cx } from '../../components/ui'

interface Board {
  period: 'week' | 'all'
  weekEnds: string
  top: { rank: number; name: string; xp: number; me: boolean }[]
  me: { xp: number; rank: number; players: number }
}

const MEDALS = ['🥇', '🥈', '🥉']

/** Haftalik liga (har dushanba yangilanadi) va umumiy reyting */
export function LeaderboardPage() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const [period, setPeriod] = useState<'week' | 'all'>('week')
  const { data, error } = useApi<Board>(`/leaderboard?period=${period}`)
  const left = data ? timeLeft(data.weekEnds) : null

  return (
    <section className="space-y-6 px-5 py-8 lg:px-10">
      <PanelPageHeader
        eyebrow={t('sidebar.leaderboard')}
        title={t('leaderboard.title')}
        subtitle={t('leaderboard.subtitle')}
        actions={
          <div role="tablist" aria-label={t('leaderboard.title')} className="inline-flex rounded-full border border-ink-100/10 bg-ink-900 p-1">
            {(['week', 'all'] as const).map((p) => (
              <button
                key={p}
                type="button"
                role="tab"
                aria-selected={period === p}
                onClick={() => setPeriod(p)}
                className={cx('rounded-full px-4 py-1.5 text-sm font-semibold transition', period === p ? 'bg-brand-500 text-white' : 'text-ink-300 hover:text-ink-100')}
              >
                {t(`leaderboard.${p}`)}
              </button>
            ))}
          </div>
        }
      />

      {!data ? (
        error ? (
          <ErrorNote>{t('errors.unknown')}</ErrorNote>
        ) : (
          <Skeleton className="h-80 max-w-5xl rounded-3xl" />
        )
      ) : (
        <div className="grid max-w-5xl gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Card padded={false} className="p-3">
            {data.top.length === 0 ? (
              <EmptyState icon="trend" title={t('leaderboard.empty')} />
            ) : (
              <ol className="space-y-1">
                {data.top.map((r) => (
                  <li
                    key={r.rank}
                    aria-current={r.me ? 'true' : undefined}
                    className={cx('flex items-center gap-4 rounded-2xl px-4 py-3', r.me ? 'bg-brand-50 ring-1 ring-brand-300' : 'hover:bg-ink-950')}
                  >
                    <span className="w-8 text-center text-lg font-extrabold text-ink-300 tabular-nums">{MEDALS[r.rank - 1] ?? r.rank}</span>
                    <span className="grid size-9 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-lavender-300 to-rose-300 text-sm font-bold text-ink-100">
                      {r.name.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="flex min-w-0 flex-1 items-center gap-2 font-semibold text-ink-100">
                      <span className="truncate">{r.name}</span>
                      {r.me && <Badge tone="brand">{t('leaderboard.you')}</Badge>}
                    </span>
                    <span className="font-extrabold text-brand-600 tabular-nums">{formatNumber(r.xp, lang)} XP</span>
                  </li>
                ))}
              </ol>
            )}
          </Card>

          <aside className="space-y-4">
            <div className="bg-brand-gradient rounded-3xl p-6 text-white shadow-pop">
              <p className="text-xs font-bold tracking-wide text-white/70 uppercase">{t('leaderboard.yourRank')}</p>
              <p className="mt-1 text-5xl font-extrabold tabular-nums">#{data.me.rank}</p>
              <p className="text-sm text-white/80">{t('leaderboard.of', { n: Math.max(data.me.players, data.me.rank) })}</p>
              <p className="mt-4 text-xl font-bold text-sand-300 tabular-nums">{formatNumber(data.me.xp, lang)} XP</p>
            </div>
            {period === 'week' && left && (
              <p className="flex items-center gap-2 rounded-2xl bg-sand-300/40 px-4 py-3 text-sm font-semibold text-ink-300">
                <Icon name="clock" className="size-4" />
                {t('leaderboard.endsIn', left)}
              </p>
            )}
          </aside>
        </div>
      )}
    </section>
  )
}
