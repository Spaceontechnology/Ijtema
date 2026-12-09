import { AlertTriangle, ChevronRight, Megaphone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { AnnouncementDTO } from '@ijtema/shared';
import { formatIstDate } from '../utils/calendar';

const TYPE_LABELS: Record<string, string> = {
  general: 'Notice',
  venue_change: 'Venue Change',
  timing_change: 'Timing Change',
  transport_update: 'Transport',
  postponement: 'Postponed',
  emergency: 'Urgent',
};

export function AnnouncementBanner({
  announcements,
  compact = false,
}: {
  announcements: AnnouncementDTO[];
  compact?: boolean;
}) {
  const { i18n } = useTranslation();
  if (!announcements || announcements.length === 0) return null;
  const lang = i18n.language as 'en' | 'hi' | 'gu' | 'ur';

  if (compact) {
    const top = announcements[0];
    const title = top.translations?.[lang]?.title || top.title;
    const isUrgent = top.isUrgent || top.type === 'emergency';

    return (
      <div
        role="region"
        aria-label="Important announcements"
        className={`flex flex-col gap-2.5 rounded-2xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${
          isUrgent
            ? 'border-red-200 bg-red-50/70'
            : 'border-[#C9A96E]/60 bg-white'
        }`}
      >
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5 sm:flex-nowrap sm:gap-3">
          <span
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold sm:text-sm ${
              isUrgent ? 'bg-[#DC2626] text-white' : 'bg-[#064E3B] text-white'
            }`}
          >
            {isUrgent ? (
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Megaphone className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{TYPE_LABELS[top.type] || 'Notice'}</span>
          </span>
          <p className="min-w-0 flex-1 text-base font-semibold leading-snug text-[#111827] sm:truncate">
            {title}
          </p>
        </div>

        <Link
          to="/announcements"
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1 self-start rounded-xl border border-[#CBD5E1] bg-[#F8FAF9] px-3.5 text-sm font-bold text-[#064E3B] hover:border-[#064E3B] sm:self-center"
        >
          <span>
            {announcements.length > 1
              ? `All ${announcements.length} updates`
              : 'Read update'}
          </span>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3" role="region" aria-label="Important announcements">
      {announcements.map((item) => {
        const translatedTitle = item.translations?.[lang]?.title;
        const translatedContent = item.translations?.[lang]?.content;
        const title = translatedTitle || item.title;
        const content = translatedContent || item.content;
        const isUrgent = item.isUrgent || item.type === 'emergency';

        return (
          <div
            key={item._id}
            className={`rounded-2xl border p-4 sm:p-5 ${
              isUrgent
                ? 'border-red-200 bg-red-50/60'
                : 'border-[#E2E8F0] bg-white'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    isUrgent ? 'bg-[#DC2626] text-white' : 'bg-[#E8F5EC] text-[#064E3B]'
                  }`}
                >
                  {isUrgent ? (
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Megaphone className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{TYPE_LABELS[item.type] || 'Notice'}</span>
                </span>
                {item.isSampleData && (
                  <span className="text-xs font-medium text-[#64748B]">Sample</span>
                )}
              </div>
              {item.publishedAt && (
                <span className="text-xs text-[#475569]">
                  {formatIstDate(item.publishedAt)}
                </span>
              )}
            </div>

            <h3 className="mt-2.5 text-base font-semibold text-[#111827]">{title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-[#475569]">{content}</p>

            {item.event && typeof item.event === 'object' && (
              <div className="mt-2.5">
                <Link
                  to={`/events/${item.event.slug}`}
                  className="text-xs font-semibold text-[#064E3B] hover:underline"
                >
                  Open event: {item.event.title}
                </Link>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
