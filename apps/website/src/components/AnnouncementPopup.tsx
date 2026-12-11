import { AlertTriangle, ChevronRight, Megaphone, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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

const STORAGE_KEY = 'ijtema_dismissed_announcements_sig';

export function AnnouncementPopup({
  announcements,
}: {
  announcements: AnnouncementDTO[];
}) {
  const { i18n } = useTranslation();
  const lang = i18n.language as 'en' | 'hi' | 'gu' | 'ur';
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const signature = useMemo(
    () => announcements.map((a) => a._id).join(','),
    [announcements],
  );

  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!announcements || announcements.length === 0) {
      setOpen(false);
      return;
    }
    try {
      const dismissed = window.sessionStorage.getItem(STORAGE_KEY);
      if (dismissed !== signature) {
        setOpen(true);
      }
    } catch {
      setOpen(true);
    }
  }, [announcements, signature]);

  const dismiss = useCallback(() => {
    setOpen(false);
    try {
      window.sessionStorage.setItem(STORAGE_KEY, signature);
    } catch {
      // Ignore storage access restrictions
    }
  }, [signature]);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        dismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, dismiss]);

  if (!open || !announcements || announcements.length === 0) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="announcement-popup-title"
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-2xl"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 bg-[#052E23] px-5 py-4 text-white">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#D8B979] text-[#052E23]">
              <Megaphone className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="announcement-popup-title"
                className="truncate text-base font-bold text-white sm:text-lg"
              >
                Important Announcements
              </h2>
              <p className="text-xs text-[#E8F5EC]/85">
                {announcements.length}{' '}
                {announcements.length === 1 ? 'active notice' : 'active notices'} (IST)
              </p>
            </div>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={dismiss}
            aria-label="Close announcements popup"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-[#064E3B] text-white transition-colors hover:border-[#D8B979] hover:text-[#D8B979]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Notice List */}
        <div className="max-h-[60vh] space-y-3 overflow-y-auto bg-[#F8FAF9] p-4 sm:p-5">
          {announcements.slice(0, 5).map((item) => {
            const title = item.translations?.[lang]?.title || item.title;
            const content = item.translations?.[lang]?.content || item.content;
            const isUrgent = item.isUrgent || item.type === 'emergency';

            return (
              <div
                key={item._id}
                className={`rounded-xl border p-4 ${
                  isUrgent
                    ? 'border-red-200 bg-red-50/75'
                    : 'border-[#E2E8F0] bg-white'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold ${
                      isUrgent
                        ? 'bg-[#DC2626] text-white'
                        : 'bg-[#E8F5EC] text-[#064E3B]'
                    }`}
                  >
                    {isUrgent ? (
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Megaphone className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{TYPE_LABELS[item.type] || 'Notice'}</span>
                  </span>
                  {item.publishedAt && (
                    <span className="text-xs font-medium text-[#475569]">
                      {formatIstDate(item.publishedAt)}
                    </span>
                  )}
                </div>

                <h3 className="mt-2.5 break-words text-base font-bold text-[#111827]">
                  {title}
                </h3>
                <p className="mt-1 break-words text-sm leading-relaxed text-[#475569]">
                  {content}
                </p>

                {item.event && typeof item.event === 'object' && (
                  <div className="mt-2.5">
                    <Link
                      to={`/events/${item.event.slug}`}
                      onClick={dismiss}
                      className="inline-flex min-h-[36px] items-center gap-1 text-xs font-bold text-[#064E3B] hover:underline"
                    >
                      <span>View gathering: {item.event.title}</span>
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Modal Footer */}
        <div className="flex flex-col-reverse gap-2.5 border-t border-[#E2E8F0] bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <button
            type="button"
            onClick={dismiss}
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-[#CBD5E1] bg-white px-5 text-sm font-semibold text-[#111827] hover:border-[#064E3B] sm:w-auto"
          >
            Close
          </button>
          <Link
            to="/announcements"
            onClick={dismiss}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#064E3B] px-5 text-sm font-bold text-white hover:bg-[#047857] sm:w-auto"
          >
            <span>All {announcements.length} Announcements</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
