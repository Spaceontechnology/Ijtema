import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

export function PageHeader({
  title,
  description,
  breadcrumbs,
  actions,
  maxWidth = 'max-w-[1280px]',
}: {
  title: string;
  description?: string;
  breadcrumbs?: BreadcrumbItem[];
  actions?: ReactNode;
  maxWidth?: 'max-w-[900px]' | 'max-w-[1080px]' | 'max-w-[1280px]';
}) {
  return (
    <section className="border-b border-[#D1E7D8] bg-[#E8F5EC]/65 py-6 sm:py-8">
      <div className={`mx-auto px-4 sm:px-6 ${maxWidth}`}>
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav
            aria-label="Breadcrumb"
            className="mb-3 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#475569]"
          >
            {breadcrumbs.map((crumb, idx) => (
              <span key={`${crumb.label}-${idx}`} className="inline-flex items-center gap-1.5">
                {idx > 0 && (
                  <ChevronRight className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                )}
                {crumb.to ? (
                  <Link to={crumb.to} className="text-[#064E3B] hover:underline">
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="truncate font-semibold text-[#111827]">{crumb.label}</span>
                )}
              </span>
            ))}
          </nav>
        )}

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="break-words text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
              {title}
            </h1>
            <div className="mt-2.5 h-[2px] w-12 rounded-full bg-[#C9A96E]" aria-hidden="true" />
            {description && (
              <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-[#334155] sm:text-base">
                {description}
              </p>
            )}
          </div>

          {actions && <div className="w-full shrink-0 sm:w-auto">{actions}</div>}
        </div>
      </div>
    </section>
  );
}
