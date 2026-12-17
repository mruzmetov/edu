import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useApi } from '../lib/useApi'
import { timeLeft } from '../lib/learning'

interface Board {
  period: 'week' | 'all'
  weekEnds: string
  top: { rank: number; name: string; xp: number; me: boolean }[]
  me: { xp: number; rank: number; players: number }
}

const MEDALS = ['🥇', '🥈', '🥉']

/** Haftalik liga (har dushanba yangilanadi) va umumiy reyting */
export function LeaderboardPage() {
  const { t } = useTranslation()
  const [period, setPeriod] = useState<'week' | 'all'>('week')
  const { data } = useApi<Board>(`/leaderboard?period=${period}`)
  const left = data ? timeLeft(data.weekEnds) : null

  return (
    <section className="space-y-6 px-5 py-8 lg:px-10">
      <div>
        <h1 className="text-3xl font-extrabold text-ink-100 sm:text-4xl">{t('leaderboard.title')}</h1>
        <p className="mt-3 max-w-3xl text-sm text-ink-300">{t('leaderboard.subtitle')}</p>
      </div>

      <div role="tablist" className="inline-flex rounded-full border border-ink-100/10 bg-ink-900 p-1">
        {(['week', 'all'] as const).map((p) => (
          <button
            key={p}
            type="button"
            role="tab"
            aria-selected={period === p}
            onClick={() => setPeriod(p)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${period === p ? 'bg-brand-500 text-white' : 'text-ink-300 hover:text-ink-100'}`}
          >
            {t(`leaderboard.${p}`)}
          </button>
        ))}
      </div>

      {!data ? (
        <div className="h-72 max-w-3xl animate-pulse rounded-3xl bg-ink-900" />
      ) : (
        <div className="grid max-w-5xl gap-6 lg:grid-cols-[2fr_1fr]">
          <div className="rounded-3xl border border-ink-100/10 bg-ink-900 p-3">
            {data.top.length === 0 ? (
              <p className="p-6 text-center text-ink-300">{t('leaderboard.empty')}</p>
            ) : (
              <ol className="divide-y divide-ink-100/5">
                {data.top.map((r) => (
                  <li
                    key={r.rank}
                    className={`flex items-center gap-4 rounded-2xl px-4 py-3 ${r.me ? 'bg-brand-500/10 ring-1 ring-brand-400/40' : ''}`}
                    aria-current={r.me ? 'true' : undefined}
                  >
                    <span className="w-8 text-center text-lg font-extrabold text-ink-300">{MEDALS[r.rank - 1] ?? r.rank}</span>
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-lavender-300 to-rose-300 text-sm font-bold text-ink-100">
                      {r.name.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-semibold text-ink-100">
                      {r.name}
                      {r.me && <span className="ml-2 rounded-full bg-brand-500 px-2 py-0.5 text-[10px] font-bold text-white uppercase">{t('leaderboard.you')}</span>}
                    </span>
                    <span className="font-extrabold text-brand-600">{r.xp.toLocaleString('uz-UZ')} XP</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
          <aside className="space-y-3">
            <div className="rounded-3xl bg-gradient-to-br from-ink-800 to-ink-900 p-6">
              <p className="text-xs font-semibold text-ink-500 uppercase">{t('leaderboard.yourRank')}</p>
              <p className="mt-1 text-4xl font-extrabold text-ink-100">#{data.me.rank}</p>
              <p className="text-sm text-ink-300">{t('leaderboard.of', { n: Math.max(data.me.players, data.me.rank) })}</p>
              <p className="mt-3 text-lg font-bold text-brand-600">{data.me.xp.toLocaleString('uz-UZ')} XP</p>
            </div>
            {period === 'week' && left && (
              <p className="rounded-2xl bg-sand-300/40 px-4 py-3 text-sm font-semibold text-ink-300">⏳ {t('leaderboard.endsIn', left)}</p>
            )}
          </aside>
        </div>
      )}
    </section>
  )
}
