import { useTranslation } from 'react-i18next'
import { PageHero } from '../components/site/PageHero'
import { BlogCard, type BlogPostSummary } from '../components/site/BlogCard'
import { useApi } from '../lib/useApi'

export function BlogPage() {
  const { t, i18n } = useTranslation()
  const { data } = useApi<{ data: BlogPostSummary[] }>(`/site/blog?limit=50&lang=${i18n.language}`)
  return (
    <>
      <PageHero title={t('blog.title')} lead={t('blog.lead')} crumbs={[{ label: t('blog.title') }]} />
      <section className="mx-auto max-w-7xl px-5 py-14">
        {!data ? (
          <div className="grid gap-6 md:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-80 animate-pulse rounded-3xl bg-ink-800" />)}</div>
        ) : data.data.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-ink-100/15 p-10 text-center text-ink-300">{t('blog.empty')}</p>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {data.data.map((p) => (
              <BlogCard key={p.id} p={p} />
            ))}
          </div>
        )}
      </section>
    </>
  )
}
