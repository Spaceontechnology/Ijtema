import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Calendar, Search, User } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import type { BlogPostDTO } from '@ijtema/shared';
import { BlogCard } from '../components/BlogCard';
import { EmptyState, ErrorState, LoadingState } from '../components/UIStates';
import { publicApi } from '../services/api';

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

  useEffect(() => {
    document.title = 'Ijtema Guides & Blog | Ijtema India';
  }, []);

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
    <div className="mx-auto max-w-[1280px] space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <div>
        <h1 className="text-2xl font-bold text-[#111827] sm:text-3xl">
          {t('sections.blogTitle')}
        </h1>
        <p className="mt-1 text-sm text-[#475569] sm:text-base">{t('sections.blogDesc')}</p>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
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
            className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] pl-10 pr-3.5 text-sm text-[#111827] focus:border-[#064E3B] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategory('')}
            className={`min-h-[44px] rounded-xl border px-3.5 text-xs font-semibold sm:text-sm ${
              selectedCategory === ''
                ? 'border-[#064E3B] bg-[#064E3B] text-white'
                : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#064E3B]'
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
                  : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#064E3B]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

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

  useEffect(() => {
    if (post) {
      document.title = post.seo?.metaTitle || `${post.title} | Ijtema India`;
    }
  }, [post]);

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
    <article className="mx-auto max-w-[900px] space-y-6 px-4 py-6 sm:px-6 sm:py-10">
      <Link
        to="/blog"
        className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[#064E3B] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to Guides &amp; Blog</span>
      </Link>

      <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white">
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
          <span className="inline-block rounded-lg bg-[#E8F5EC] px-3 py-1 text-xs font-bold text-[#064E3B]">
            {category}
          </span>

          <h1 className="mt-3 break-words text-2xl font-bold leading-snug text-[#111827] sm:text-3xl">
            {title}
          </h1>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-[#E2E8F0] pb-5 text-sm text-[#475569]">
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
    </article>
  );
}
