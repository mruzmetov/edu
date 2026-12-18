import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApi } from '../../lib/useApi'

interface Subject {
  id: number
  slug: string
  name: string
  description: string | null
  category: string
  icon: string | null
  labCount: number
  done: number
}

export function AttestationPage() {
  const { t, i18n } = useTranslation()
  const { data } = useApi<{ data: Subject[] }>(`/attestation/subjects?lang=${i18n.language}`)
  const [cat, setCat] = useState<string | null>(null)
  const [q, setQ] = useState('')

  const subjects = data?.data ?? []
  const categories = useMemo(() => [...new Set(subjects.map((s) => s.category))], [subjects])
  const shown = subjects.filter((s) => (!cat || s.category === cat) && s.name.toLowerCase().includes(q.trim().toLowerCase()))

  return (
    <section className="mx-auto max-w-7xl px-5 py-12">
      <div className="relative overflow-hidden rounded-3xl border border-ink-100/10 bg-gradient-to-br from-lavender-300/70 via-ink-900 to-sand-300/50 p-8 sm:p-10">
        <div className="pointer-events-none absolute -top-20 -right-20 size-72 rounded-full bg-rose-300/40 blur-3xl" />
        <span className="relative rounded-full bg-ink-100/10 px-3 py-1 text-xs font-bold tracking-wide text-brand-600 uppercase">{t('attestation.bannerBadge')}</span>
        <h1 className="relative mt-4 max-w-3xl text-3xl leading-tight font-extrabold text-ink-100 sm:text-4xl">{t('attestation.bannerTitle')}</h1>
        <p className="relative mt-3 max-w-2xl text-ink-100">{t('attestation.bannerText')}</p>
      </div>

      <div className="mt-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-ink-100">{t('attestation.subjects')}</h2>
          <p className="mt-1 max-w-2xl text-sm text-ink-300">{t('attestation.lead')}</p>
        </div>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t('attestation.search')}
          aria-label={t('attestation.search')}
          className="w-full max-w-xs rounded-full border border-ink-100/10 bg-ink-900 px-4 py-2.5 text-sm text-ink-100 placeholder:text-ink-500 focus:border-brand-400 focus:outline-none"
        />
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {[null, ...categories].map((c) => (
          <button
            key={c ?? 'all'}
            type="button"
            onClick={() => setCat(c)}
            aria-pressed={cat === c}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${cat === c ? 'bg-brand-500 text-white' : 'border border-ink-100/10 text-ink-300 hover:text-ink-100'}`}
          >
            {c ?? t('attestation.all')}
          </button>
        ))}
      </div>

      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {shown.map((s) => {
          const pct = s.labCount ? Math.round((s.done / s.labCount) * 100) : 0
          return (
            <li key={s.id}>
              <Link to={`/attestatsiya/${s.slug}`} className="group flex h-full flex-col rounded-2xl border border-ink-100/10 bg-ink-900 p-5 transition hover:border-brand-400/60">
                <span className="grid size-12 place-items-center rounded-xl bg-ink-100/5 text-2xl" aria-hidden="true">
                  {s.icon ?? '📘'}
                </span>
                <h3 className="mt-4 font-bold text-ink-100 group-hover:text-brand-600">{s.name}</h3>
                <p className="mt-1 text-xs text-ink-500">{s.category}</p>
                <div className="mt-auto pt-5">
                  {s.labCount > 0 ? (
                    <>
                      <div className="h-1.5 overflow-hidden rounded-full bg-ink-100/10">
                        <div className="h-full rounded-full bg-brand-500" style={{ width: `${pct}%` }} />
                      </div>
                      <p className="mt-2 text-xs text-ink-300">
                        {t('attestation.materials', { count: s.labCount })} · {t('attestation.progress', { done: s.done, total: s.labCount })}
                      </p>
                    </>
                  ) : (
                    <p className="text-xs text-ink-500">{t('attestation.soon')}</p>
                  )}
                </div>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
