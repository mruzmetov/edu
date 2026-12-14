import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApi } from '../lib/useApi'
import { ATTESTATION_HERO, subjectImage } from '../lib/images'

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
      <div className="relative overflow-hidden rounded-3xl border border-ink-100/10 p-8 sm:p-10">
        <img src={ATTESTATION_HERO} alt="" width={1600} height={600} className="absolute inset-0 size-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#1d1a33]/90 via-[#1d1a33]/70 to-[#1d1a33]/25" />
        <span className="relative rounded-full bg-white/90 px-3 py-1 text-xs font-bold tracking-wide text-brand-600 uppercase">{t('attestation.bannerBadge')}</span>
        <h1 className="relative mt-4 max-w-3xl text-3xl leading-tight font-extrabold text-white sm:text-4xl">{t('attestation.bannerTitle')}</h1>
        <p className="relative mt-3 max-w-2xl text-white/85">{t('attestation.bannerText')}</p>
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
              <Link to={`/attestatsiya/${s.slug}`} className="group flex h-full flex-col overflow-hidden rounded-2xl border border-ink-100/10 bg-ink-900 transition hover:border-brand-400/60">
                <div className="relative aspect-[16/9] overflow-hidden bg-ink-800">
                  <img
                    src={subjectImage(s.slug)}
                    alt=""
                    loading="lazy"
                    width={800}
                    height={450}
                    className="size-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <span className="absolute bottom-3 left-3 grid size-10 place-items-center rounded-xl bg-white/90 text-xl shadow-sm" aria-hidden="true">
                    {s.icon ?? '📘'}
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-5 pt-4">
                <h3 className="font-bold text-ink-100 group-hover:text-brand-600">{s.name}</h3>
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
                </div>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
