import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { LuArrowRight, LuGraduationCap } from 'react-icons/lu'
import { PageHero } from '../components/site/PageHero'
import { CourseCard, type CourseSummary } from '../components/site/CourseCard'
import { useApi } from '../lib/useApi'
import { fieldHref, sectionHref, useFields, type FieldSummary } from '../lib/fields'
import { pickIcon } from '../lib/icons'
import { assetUrl } from '../lib/asset'

interface FieldDetail {
  field: { slug: string; name: string; description: string | null; icon: string | null; coverUrl: string | null }
  sections: { id: number; slug: string; name: string; description: string | null; icon: string | null; coverUrl: string | null; courses: CourseSummary[] }[]
}

function NotFound() {
  const { t } = useTranslation()
  return (
    <section className="mx-auto max-w-3xl px-5 py-24 text-center text-ink-300">
      {t('fields.notFound')}{' '}
      <Link to="/sohalar" className="font-semibold text-brand-600">
        {t('nav.allFields')}
      </Link>
    </section>
  )
}

function Skeleton() {
  return (
    <div className="mx-auto grid max-w-7xl gap-6 px-5 py-14 md:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-72 animate-pulse rounded-3xl bg-ink-800" />
      ))}
    </div>
  )
}

/** Bo'lim belgisi (lavanda plitka, indigo ikonka) */
function SectionIcon({ slug, icon, size = 'md' }: { slug: string; icon: string | null; size?: 'md' | 'lg' }) {
  const Icon = pickIcon(slug, icon)
  return (
    <span className={`grid shrink-0 place-items-center bg-lavender-100 text-brand-600 ${size === 'lg' ? 'size-12 rounded-2xl' : 'size-10 rounded-xl'}`} aria-hidden="true">
      <Icon className={size === 'lg' ? 'size-6' : 'size-5'} />
    </span>
  )
}

/** Attestatsiya fani bilan bir xil slug'li Ta'lim bo'limlari uchun havola */
function useAttestationSlugs(enabled: boolean) {
  const { i18n } = useTranslation()
  const { data } = useApi<{ data: { slug: string }[] }>(enabled ? `/attestation/subjects?lang=${i18n.language}` : null)
  return new Set((data?.data ?? []).map((s) => s.slug))
}

/** /sohalar: barcha sohalar va ularning bo'limlari */
function AllFields({ fields }: { fields: FieldSummary[] }) {
  const { t } = useTranslation()
  return (
    <>
      <PageHero title={t('fields.title')} lead={t('fields.lead')} crumbs={[{ label: t('nav.fields') }]} />
      <div className="mx-auto max-w-7xl space-y-10 px-5 py-14">
        {fields.map((f) => {
          const Icon = pickIcon(f.slug, f.icon)
          return (
            <section key={f.slug} className="overflow-hidden rounded-3xl border border-ink-100/10 bg-ink-900">
              {f.coverUrl && <img src={assetUrl(f.coverUrl)} alt="" className="h-36 w-full object-cover" loading="lazy" />}
              <div className="p-6 sm:p-8">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-lavender-100 text-brand-600" aria-hidden="true">
                  <Icon className="size-7" />
                </span>
                <div className="flex-1">
                  <h2 className="text-2xl font-extrabold text-ink-100">{f.name}</h2>
                  {f.description && <p className="mt-1 text-sm text-ink-300">{f.description}</p>}
                </div>
                <Link to={fieldHref(f.slug)} className="inline-flex items-center gap-2 rounded-full bg-brand-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-600">
                  {t('fields.open')} <LuArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
              <ul className="mt-6 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {f.sections.map((s) => (
                  <li key={s.slug}>
                    <Link to={sectionHref(f.slug, s.slug)} className="flex items-center gap-3 rounded-2xl border border-ink-100/10 p-3 transition hover:border-brand-400">
                      <SectionIcon slug={s.slug} icon={s.icon} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-bold text-ink-100">{s.name}</span>
                        <span className="block text-xs text-ink-500">{t('fields.courseCount', { count: s.courseCount })}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              </div>
            </section>
          )
        })}
      </div>
    </>
  )
}

/** /sohalar/:field: sohaning har bir bo'limi va undagi kurslar */
function FieldView({ data }: { data: FieldDetail }) {
  const { t } = useTranslation()
  const { field, sections } = data
  const attestation = useAttestationSlugs(field.slug === 'talim')
  return (
    <>
      <PageHero
        icon={pickIcon(field.slug, field.icon)}
        image={field.coverUrl}
        title={field.name}
        lead={field.description}
        crumbs={[{ to: '/sohalar', label: t('nav.fields') }, { label: field.name }]}
      />
      <nav aria-label={t('fields.sections')} className="sticky top-16 z-20 border-b border-ink-100/5 bg-ink-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-5 py-3">
          {sections.map((s) => (
            <a key={s.slug} href={`#${s.slug}`} className="shrink-0 rounded-full border border-ink-100/10 bg-ink-900 px-4 py-1.5 text-sm font-semibold text-ink-300 hover:border-brand-400 hover:text-brand-600">
              {s.name}
              <span className="ml-1.5 text-xs text-ink-500">{s.courses.length}</span>
            </a>
          ))}
        </div>
      </nav>
      <div className="mx-auto max-w-7xl space-y-12 px-5 py-12">
        {sections.map((s) => (
          <section key={s.slug} id={s.slug} className="scroll-mt-36">
            <div className={`relative flex flex-wrap items-center gap-4 overflow-hidden ${s.coverUrl ? 'rounded-3xl bg-ink-100 px-6 py-8 sm:px-8' : ''}`}>
              {s.coverUrl && (
                <>
                  <img src={assetUrl(s.coverUrl)} alt="" className="absolute inset-0 size-full object-cover" loading="lazy" />
                  <div className="absolute inset-0 bg-ink-100/65" aria-hidden="true" />
                </>
              )}
              <div className="relative">
                <SectionIcon slug={s.slug} icon={s.icon} size="lg" />
              </div>
              <div className="relative flex-1">
                <h2 className={`text-2xl font-extrabold ${s.coverUrl ? 'text-white' : 'text-ink-100'}`}>
                  <Link to={sectionHref(field.slug, s.slug)} className={s.coverUrl ? 'hover:underline' : 'hover:text-brand-600'}>
                    {s.name}
                  </Link>
                </h2>
                {s.description && <p className={`text-sm ${s.coverUrl ? 'text-white/85' : 'text-ink-300'}`}>{s.description}</p>}
              </div>
              {attestation.has(s.slug) && (
                <Link to={`/attestatsiya/${s.slug}`} className="relative inline-flex items-center gap-2 rounded-full border border-ink-100/15 bg-ink-900 px-4 py-2 text-sm font-semibold text-brand-600 hover:border-brand-400">
                  <LuGraduationCap className="size-4" aria-hidden="true" /> {t('fields.attestation')}
                </Link>
              )}
            </div>
            {s.courses.length > 0 ? (
              <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {s.courses.map((c) => (
                  <CourseCard key={c.id} c={c} />
                ))}
              </div>
            ) : (
              <p className="mt-4 rounded-2xl border border-dashed border-ink-100/15 px-5 py-4 text-sm text-ink-500">{t('fields.noCourses')}</p>
            )}
          </section>
        ))}
      </div>
    </>
  )
}

/** /sohalar/:field/:section: bitta bo'lim kurslari */
function SectionView({ data, slug }: { data: FieldDetail; slug: string }) {
  const { t } = useTranslation()
  const { field, sections } = data
  const s = sections.find((x) => x.slug === slug)
  const attestation = useAttestationSlugs(field.slug === 'talim')
  if (!s) return <NotFound />
  return (
    <>
      <PageHero
        icon={pickIcon(s.slug, s.icon)}
        image={s.coverUrl || field.coverUrl}
        title={s.name}
        lead={s.description}
        crumbs={[{ to: '/sohalar', label: t('nav.fields') }, { to: fieldHref(field.slug), label: field.name }, { label: s.name }]}
      />
      <section className="mx-auto max-w-7xl px-5 py-12">
        {attestation.has(s.slug) && (
          <Link to={`/attestatsiya/${s.slug}`} className="mb-8 flex items-center gap-3 rounded-2xl bg-lavender-100 px-5 py-4 text-sm font-semibold text-ink-100 hover:text-brand-600">
            <LuGraduationCap className="size-5 text-brand-600" aria-hidden="true" />
            <span className="flex-1">{t('fields.attestationHint')}</span>
            <LuArrowRight className="size-4" aria-hidden="true" />
          </Link>
        )}
        {s.courses.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {s.courses.map((c) => (
              <CourseCard key={c.id} c={c} />
            ))}
          </div>
        ) : (
          <p className="rounded-3xl border border-dashed border-ink-100/15 p-12 text-center text-ink-500">{t('fields.noCourses')}</p>
        )}
        <h2 className="mt-14 text-lg font-bold text-ink-100">{t('fields.otherSections', { field: field.name })}</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {sections
            .filter((x) => x.slug !== s.slug)
            .map((x) => (
              <Link key={x.slug} to={sectionHref(field.slug, x.slug)} className="rounded-full border border-ink-100/10 bg-ink-900 px-4 py-1.5 text-sm font-semibold text-ink-300 hover:border-brand-400 hover:text-brand-600">
                {x.name}
              </Link>
            ))}
        </div>
      </section>
    </>
  )
}

export function FieldsPage() {
  const { field, section } = useParams()
  const { i18n } = useTranslation()
  const fields = useFields()
  const { data, error } = useApi<FieldDetail>(field ? `/fields/${field}?lang=${i18n.language}` : null)
  if (!field) return fields ? <AllFields fields={fields} /> : <Skeleton />
  if (error) return <NotFound />
  if (!data) return <Skeleton />
  return section ? <SectionView data={data} slug={section} /> : <FieldView data={data} />
}
