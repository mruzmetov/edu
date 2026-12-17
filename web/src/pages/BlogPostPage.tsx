import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { PageHero } from '../components/site/PageHero'
import { BlogCard, type BlogPostSummary } from '../components/site/BlogCard'
import { useApi } from '../lib/useApi'
import { formatDate } from '../lib/format'
import { LuArrowLeft } from 'react-icons/lu'

export function BlogPostPage() {
  const { slug } = useParams()
  const { t, i18n } = useTranslation()
  const { data, error } = useApi<{ post: BlogPostSummary & { body: string | null } }>(`/site/blog/${slug}?lang=${i18n.language}`)
  const { data: more } = useApi<{ data: BlogPostSummary[] }>(`/site/blog?limit=4&lang=${i18n.language}`)

  if (error)
    return (
      <section className="mx-auto max-w-3xl px-5 py-24 text-center">
        <p className="text-ink-300">{t('blog.notFound')}</p>
        <Link to="/blog" className="mt-6 inline-block font-semibold text-brand-600">
          <LuArrowLeft className="inline-block size-4 align-[-0.2em]" aria-hidden="true" /> {t('blog.back')}
        </Link>
      </section>
    )
  if (!data) return <div className="mx-auto mt-14 h-72 max-w-4xl animate-pulse rounded-3xl bg-ink-800" />

  const { post } = data
  // Matn paragraflarga bo'linadi; HTML sifatida emas, oddiy matn sifatida chiqariladi
  const paragraphs = (post.body ?? '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
  const others = (more?.data ?? []).filter((p) => p.slug !== post.slug).slice(0, 3)

  return (
    <>
      <PageHero title={post.title} crumbs={[{ to: '/blog', label: t('blog.title') }, { label: t(`blog.tags.${post.tag}`) }]} />
      <article className="mx-auto max-w-3xl px-5 py-14">
        <p className="text-sm text-ink-500">
          <time dateTime={post.publishedAt}>{formatDate(post.publishedAt, i18n.language)}</time> · {t(`blog.tags.${post.tag}`)}
        </p>
        {post.coverUrl && <img src={post.coverUrl} alt="" className="mt-6 aspect-[16/9] w-full rounded-3xl object-cover" />}
        {post.excerpt && <p className="mt-6 text-lg leading-relaxed font-semibold text-ink-100">{post.excerpt}</p>}
        <div className="mt-6 space-y-5 leading-relaxed text-ink-300">
          {paragraphs.map((p, i) => (
            <p key={i} className="whitespace-pre-line">
              {p}
            </p>
          ))}
        </div>
        <Link to="/blog" className="mt-10 inline-block font-semibold text-brand-600 hover:underline">
          <LuArrowLeft className="inline-block size-4 align-[-0.2em]" aria-hidden="true" /> {t('blog.back')}
        </Link>
      </article>
      {others.length > 0 && (
        <section className="mx-auto max-w-7xl px-5">
          <h2 className="text-2xl font-extrabold text-ink-100">{t('home.blogTitle')}</h2>
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {others.map((p) => (
              <BlogCard key={p.id} p={p} />
            ))}
          </div>
        </section>
      )}
    </>
  )
}
