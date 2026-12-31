import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Icon } from '../../components/icons/Icon'
import { PageHeader } from '../../components/layout/PageHeader'
import { subjectImage } from '../../lib/images'
import { Badge, Container, EmptyState, ProgressBar, SectionHeading, Skeleton, buttonClass, cx } from '../../components/ui'
import { useApi } from '../../lib/useApi'

interface Subject {
  id: number
  slug: string
  name: string
  description: string | null
  category: string
  icon: string | null
  labCount: number
  /** Testi bor darslar soni: o'zlashtirish shu bo'yicha hisoblanadi */
  testCount?: number
  done: number
}

export function AttestationPage() {
  const { t, i18n } = useTranslation()
  const { data, error } = useApi<{ data: Subject[] }>(`/attestation/subjects?lang=${i18n.language}`)
  const [cat, setCat] = useState<string | null>(null)
  const [q, setQ] = useState('')

  const subjects = data?.data ?? []
  const categories = useMemo(() => [...new Set(subjects.map((s) => s.category))], [subjects])
  const shown = subjects.filter((s) => (!cat || s.category === cat) && s.name.toLowerCase().includes(q.trim().toLowerCase()))
  const highlights = t('pub.attestation.highlights', { returnObjects: true }) as unknown

  return (
    <>
      <PageHeader
        crumbs={[{ label: t('attestation.title') }]}
        eyebrow={t('attestation.bannerBadge')}
        title={t('attestation.bannerTitle')}
        lead={t('attestation.bannerText')}
        actions={
          <a href="#fanlar" className={buttonClass({ size: 'lg' })}>
            {t('attestation.start')}
            <Icon name="arrowRight" className="size-4" />
          </a>
        }
      >
        {Array.isArray(highlights) && (
          <ul className="mt-6 flex flex-wrap gap-2">
            {(highlights as string[]).map((h) => (
              <li key={h} className="inline-flex items-center gap-1.5 rounded-full border border-brand-100 bg-ink-900/80 px-3.5 py-1.5 text-sm font-semibold text-brand-700">
                <Icon name="checkCircle" className="size-4" />
                {h}
              </li>
            ))}
          </ul>
        )}
      </PageHeader>

      <Container className="py-12">
        <section aria-labelledby="fanlar" className="scroll-mt-24">
          <SectionHeading
            id="fanlar"
            title={t('attestation.subjects')}
            lead={t('attestation.lead')}
            action={
              <div className="relative w-full sm:w-80">
                <Icon name="search" className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink-500" />
                <input
                  type="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={t('attestation.search')}
                  aria-label={t('attestation.search')}
                  className="h-11 w-full rounded-full border border-ink-700 bg-ink-900 pr-4 pl-11 text-sm text-ink-100 shadow-card placeholder:text-ink-500 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 focus:outline-none"
                />
              </div>
            }
          />

          <div className="mt-6 flex flex-wrap gap-2">
            {[null, ...categories].map((c) => (
              <button
                key={c ?? 'all'}
                type="button"
                onClick={() => setCat(c)}
                aria-pressed={cat === c}
                className={cx(
                  'rounded-full px-4 py-2 text-sm font-semibold transition',
                  cat === c ? 'bg-brand-500 text-white shadow-md shadow-brand-500/25' : 'border border-ink-700 bg-ink-900 text-ink-300 hover:border-brand-300 hover:text-brand-700',
                )}
              >
                {c ?? t('attestation.all')}
              </button>
            ))}
          </div>

          {!data && !error ? (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-52 rounded-3xl" />
              ))}
            </div>
          ) : shown.length === 0 ? (
            <EmptyState icon="search" title={t('pub.attestation.noMatch')} className="mt-6" />
          ) : (
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {shown.map((s) => {
                const tests = s.testCount ?? s.labCount
                const pct = tests ? Math.round((s.done / tests) * 100) : 0
                return (
                  <li key={s.id}>
                    <Link
                      data-reveal
                      to={`/attestatsiya/${s.slug}`}
                      className="group flex h-full flex-col overflow-hidden rounded-3xl border border-ink-700 bg-ink-900 shadow-card transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-pop motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                    >
                      <div className="relative aspect-[16/9] overflow-hidden bg-ink-800">
                        <img
                          src={subjectImage(s.slug)}
                          alt=""
                          loading="lazy"
                          width={800}
                          height={450}
                          className="size-full object-cover transition duration-500 group-hover:scale-[1.03] motion-reduce:transition-none"
                        />
                        <span className="absolute bottom-3 left-3 grid size-11 place-items-center rounded-2xl bg-white/90 text-2xl shadow-sm" aria-hidden="true">
                          {s.icon ?? '📘'}
                        </span>
                        <Badge tone="neutral" className="absolute top-3 right-3 shadow-sm">{s.category}</Badge>
                      </div>
                      <div className="flex flex-1 flex-col p-5 pt-4">
                      <h3 className="font-bold text-ink-100 group-hover:text-brand-700">{s.name}</h3>
                      <div className="mt-auto pt-5">
                        {s.labCount > 0 ? (
                          <>
                            <ProgressBar value={pct} label={s.name} />
                            <p className="mt-2 text-xs text-ink-500">
                              {t('attestation.materials', { count: s.labCount })} · {t('attestation.progress', { done: s.done, total: tests })}
                            </p>
                          </>
                        ) : (
                          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500">
                            <Icon name="clock" className="size-4" />
                            {t('attestation.soon')}
                          </p>
                        )}
                      </div>
                      </div>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </Container>
    </>
  )
}
