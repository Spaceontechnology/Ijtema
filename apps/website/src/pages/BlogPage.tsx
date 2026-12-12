import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Calendar, Search, User } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import type { BlogPostDTO } from '@ijtema/shared';
import { BlogCard } from '../components/BlogCard';
import { PageHeader } from '../components/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '../components/UIStates';
import { publicApi } from '../services/api';
import { usePageSeo } from '../utils/seo';

function formatIstDate(iso?: string): string {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export function BlogListPage() {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');

  usePageSeo({
    title: 'Tablighi Jamaat Ijtema Guides, Travel Tips & Preparation | Ijtema India',
    description:
      'Practical guides on Tablighi Jamaat Ijtema preparation, packing checklists, senior accessibility, station shuttles, and campus adab.',
    canonicalPath: '/blog',
  });

  const query = useQuery({
    queryKey: ['public-blogs'],
    queryFn: () => publicApi.getBlogs(),
  });

  const allPosts = query.data?.data ?? [];
  const categories = Array.from(new Set(allPosts.map((p) => p.category))).filter(Boolean);

  const filtered = allPosts.filter((p) => {
    const matchCat = !selectedCategory || p.category === selectedCategory;
    const q = search.trim().toLowerCase();
    const matchQuery =
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.excerpt.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q) ||
      p.authorName.toLowerCase().includes(q);
    return matchCat && matchQuery;
  });

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Guides & Blog' }]}
        title={t('sections.blogTitle')}
        description={t('sections.blogDesc')}
      />

      <section aria-label="Filter articles" className="border-b border-[#E2E8F0] bg-white py-5">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-3 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="relative flex-1 sm:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#064E3B]"
              aria-hidden="true"
            />
            <label htmlFor="blog-search" className="sr-only">
              Search guides and articles
            </label>
            <input
              id="blog-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search guides, accessibility, travel..."
              className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAF9] pl-10 pr-3.5 text-sm text-[#111827] focus:border-[#064E3B] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategory('')}
              className={`min-h-[44px] rounded-xl border px-3.5 text-xs font-semibold sm:text-sm ${
                selectedCategory === ''
                  ? 'border-[#064E3B] bg-[#064E3B] text-white'
                  : 'border-[#CBD5E1] bg-[#F8FAF9] text-[#334155] hover:border-[#064E3B] hover:bg-white'
              }`}
            >
              All Topics
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[44px] rounded-xl border px-3.5 text-xs font-semibold sm:text-sm ${
                  selectedCategory === cat
                    ? 'border-[#064E3B] bg-[#064E3B] text-white'
                    : 'border-[#CBD5E1] bg-[#F8FAF9] text-[#334155] hover:border-[#064E3B] hover:bg-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section aria-label="Blog articles" className="bg-[#F8FAF9] py-8 sm:py-10">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
          {query.isLoading && <LoadingState />}
          {query.isError && <ErrorState onRetry={() => void query.refetch()} />}

          {!query.isLoading && !query.isError && filtered.length === 0 && (
            <EmptyState
              title="No matching articles found"
              description="Try clearing the search query or topic filter."
              actionLabel="Show all articles"
              onAction={() => {
                setSearch('');
                setSelectedCategory('');
              }}
            />
          )}

          {filtered.length > 0 && (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((post) => (
                <BlogCard key={post._id} post={post} />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export function BlogDetailPage() {
  const { slug = '' } = useParams();
  const { t, i18n } = useTranslation();
  const lang = i18n.language as keyof NonNullable<BlogPostDTO['translations']>;

  const query = useQuery({
    queryKey: ['public-blog-detail', slug],
    queryFn: () => publicApi.getBlogBySlug(slug),
    enabled: Boolean(slug),
  });

  const post = query.data?.data;

  const blogJsonLd = useMemo(() => {
    if (!post) return undefined;
    return {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: post.title,
      description: post.seo?.metaDescription || post.excerpt,
      datePublished: post.publishedAt || post.createdAt,
      dateModified: post.updatedAt || post.publishedAt || post.createdAt,
      author: {
        '@type': 'Person',
        name: post.authorName || 'Ijtema India Editorial Desk',
      },
      publisher: {
        '@type': 'Organization',
        name: 'Ijtema India',
      },
    };
  }, [post]);

  usePageSeo({
    title: post ? post.seo?.metaTitle || `${post.title} | Ijtema India` : 'Ijtema Guide | Ijtema India',
    description:
      post?.seo?.metaDescription ||
      post?.excerpt ||
      'Practical Tablighi Jamaat Ijtema preparation and attendee travel guide.',
    canonicalPath: `/blog/${slug}`,
    ogType: 'article',
    ogImage: post?.coverImageUrl || undefined,
    jsonLd: blogJsonLd,
  });

  if (query.isLoading) {
    return (
      <div className="mx-auto max-w-[900px] px-4 py-8 sm:px-6">
        <LoadingState />
      </div>
    );
  }

  if (query.isError || !post) {
    return (
      <div className="mx-auto max-w-[900px] px-4 py-8 sm:px-6">
        <ErrorState onRetry={() => void query.refetch()} />
      </div>
    );
  }

  const localized = post.translations?.[lang];
  const title = localized?.title?.trim() || post.title;
  const category = localized?.category?.trim() || post.category;
  const content = localized?.content?.trim() || post.content;
  const dateLabel = formatIstDate(post.publishedAt || post.createdAt);

  return (
    <div>
      <PageHeader
        maxWidth="max-w-[900px]"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Guides & Blog', to: '/blog' },
          { label: category },
        ]}
        title={title}
        actions={
          <Link
            to="/blog"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#064E3B]/25 bg-white px-4 text-sm font-semibold text-[#064E3B] hover:border-[#064E3B]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Guides &amp; Blog</span>
          </Link>
        }
      />

      <article className="bg-[#F8FAF9] py-8 sm:py-10">
        <div className="mx-auto max-w-[900px] px-4 sm:px-6">
          <div className="overflow-hidden rounded-2xl border border-[#CBD5E1]/90 bg-white">
            <div className="aspect-[16/9] max-h-[420px] w-full overflow-hidden bg-[#E8F5EC]">
              <img
                src={post.coverImageUrl || '/images/card-ijtema.webp'}
                alt={title}
                width={1024}
                height={576}
                className="h-full w-full object-cover"
              />
            </div>

            <div className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-[#E2E8F0] pb-5 text-sm text-[#475569]">
                <span className="inline-block rounded-lg bg-[#E8F5EC] px-3 py-1 text-xs font-bold text-[#064E3B]">
                  {category}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <User className="h-4 w-4 text-[#064E3B]" aria-hidden="true" />
                  <span>
                    {t('cards.byPrefix', { defaultValue: 'By' })}{' '}
                    <strong className="font-semibold text-[#111827]">{post.authorName}</strong>
                  </span>
                </span>
                {dateLabel && (
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 text-[#064E3B]" aria-hidden="true" />
                    <span>{dateLabel} (IST)</span>
                  </span>
                )}
              </div>

              <div className="mt-6 space-y-4 break-words whitespace-pre-line text-base leading-relaxed text-[#111827]">
                {content}
              </div>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}
