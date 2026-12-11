import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { BlogPostDTO } from '@ijtema/shared';

export function BlogCard({ post }: { post: BlogPostDTO }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as keyof NonNullable<BlogPostDTO['translations']>;
  const localized = post.translations?.[lang];

  const title = localized?.title?.trim() || post.title;
  const category = localized?.category?.trim() || post.category;
  const coverSrc = post.coverImageUrl || '/images/card-ijtema.webp';

  return (
    <article className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white transition-[colors,transform] active:scale-[0.99] hover:border-[#064E3B]/45">
      <Link to={`/blog/${post.slug}`} className="flex flex-1 flex-row items-stretch sm:flex-col">
        <div className="aspect-square w-28 shrink-0 overflow-hidden bg-[#E8F5EC] sm:aspect-[4/3] sm:w-full">
          <img
            src={coverSrc}
            alt={title}
            width={640}
            height={480}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-between p-3.5 sm:p-6">
          <div>
            <p className="text-[11px] font-semibold text-[#475569] sm:text-xs">{category}</p>
            <h3 className="mt-1 line-clamp-2 break-words text-base font-bold leading-snug text-[#111827] transition-colors group-hover:text-[#064E3B] sm:mt-1.5 sm:text-lg">
              {title}
            </h3>
          </div>

          <p className="mt-2 truncate text-xs text-[#475569] sm:mt-4">
            {t('cards.byPrefix', { defaultValue: 'By' })}{' '}
            <span className="font-semibold text-[#111827]">{post.authorName}</span>
          </p>
        </div>
      </Link>
    </article>
  );
}
