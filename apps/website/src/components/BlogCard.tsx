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
    <article className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white transition-colors hover:border-[#064E3B]/45">
      <Link to={`/blog/${post.slug}`} className="flex flex-1 flex-col">
        <div className="aspect-[4/3] w-full overflow-hidden bg-[#E8F5EC]">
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

        <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
          <div>
            <p className="text-xs font-medium text-[#64748B]">{category}</p>
            <h3 className="mt-1.5 break-words text-lg font-bold leading-snug text-[#111827] transition-colors group-hover:text-[#064E3B]">
              {title}
            </h3>
          </div>

          <p className="mt-4 text-xs text-[#64748B]">
            {t('cards.byPrefix', { defaultValue: 'By' })}{' '}
            <span className="font-semibold text-[#111827]">{post.authorName}</span>
          </p>
        </div>
      </Link>
    </article>
  );
}
