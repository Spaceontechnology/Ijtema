import { ArrowRight, Clock, Landmark, MapPin, Share2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { IjtemaEventDTO } from '@ijtema/shared';
import { buildEventPath, shareEvent } from '../utils/calendar';
import { getEventCardImage } from '../utils/cardVisuals';
import { useLiveEventStatus } from './EventCountdown';
import { EventStatus } from './EventStatus';

export function UpcomingIjtemaCard({
  event,
  highlighted = false,
}: {
  event: IjtemaEventDTO;
  highlighted?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const live = useLiveEventStatus(event);
  const [copied, setCopied] = useState(false);
  const lang = i18n.language as keyof NonNullable<IjtemaEventDTO['translations']>;
  const localized = event.translations?.[lang];

  const title = localized?.title?.trim() || event.title;
  const summary = localized?.summary?.trim() || event.summary;
  const categoryName =
    typeof event.category === 'object' ? event.category.name : 'Ijtema';
  const districtName = typeof event.district === 'object' ? event.district.name : '';
  const stateName = typeof event.state === 'object' ? event.state.name : '';
  const eventUrl = buildEventPath(event);
  const { src } = getEventCardImage(event);

  const handleShare = async () => {
    const res = await shareEvent(event);
    if (res === 'copied') {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <article className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white transition-colors hover:border-[#064E3B]/45">
      <div className="relative aspect-[21/9] w-full overflow-hidden bg-[#E8F5EC] sm:aspect-[16/10]">
        <Link to={eventUrl} tabIndex={-1} aria-hidden="true" className="block h-full w-full">
          <img
            src={src}
            alt=""
            width={640}
            height={400}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </Link>

        <div className="pointer-events-none absolute left-3.5 top-3.5 flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-white/95 px-3 py-1.5 text-xs font-bold text-[#064E3B] shadow-sm">
            {live.countdownLabel}
          </span>
          {live.lifecycleStatus !== 'upcoming' && (
            <EventStatus status={live.lifecycleStatus} isSampleData={false} />
          )}
        </div>

        <button
          type="button"
          onClick={() => void handleShare()}
          aria-label={`${t('cards.share')} ${title}`}
          title={t('cards.share')}
          className="absolute right-3 top-3 inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-full bg-white/95 px-3 text-xs font-semibold text-[#111827] shadow-sm transition-colors hover:bg-[#064E3B] hover:text-white"
        >
          <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          {copied && <span>Copied</span>}
        </button>
      </div>

      <div className="flex flex-1 flex-col justify-between p-3.5 sm:p-6">
        <div className="min-w-0">
          <h3 className="break-words text-lg font-bold leading-snug text-[#111827] sm:text-xl">
            <Link to={eventUrl} className="hover:text-[#064E3B] hover:underline">
              {title}
            </Link>
          </h3>

          <p className="mt-1.5 line-clamp-1 text-sm leading-relaxed text-[#475569] sm:mt-2 sm:line-clamp-2">
            {summary}
          </p>

          <ul className="mt-3 space-y-1.5 text-sm font-medium text-[#334155] sm:mt-4 sm:space-y-2">
            <li className="flex items-center gap-2">
              <Clock className="h-4 w-4 shrink-0 text-[#064E3B]" aria-hidden="true" />
              <span className="truncate">
                {live.totalDays === 1
                  ? t('cards.daysGathering', { count: live.totalDays })
                  : t('cards.daysGatheringPlural', { count: live.totalDays })}{' '}
                · {t('cards.startsAt', { time: live.istStartFormatted.replace(' IST', '') })}
              </span>
            </li>
            <li className="flex items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0 text-[#064E3B]" aria-hidden="true" />
              <span className="truncate">
                {districtName}, {stateName}
              </span>
            </li>
            <li className="flex items-center gap-2">
              <Landmark className="h-4 w-4 shrink-0 text-[#064E3B]" aria-hidden="true" />
              <span className="truncate">{event.venueName}</span>
            </li>
          </ul>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#E2E8F0] pt-3.5 sm:mt-6 sm:pt-4">
          <div className="min-w-0">
            <span className="block truncate text-xs font-semibold text-[#475569]">
              {categoryName}
            </span>
            <span className="block truncate text-base font-bold text-[#111827] sm:text-lg">
              {live.istDateRangeLabel}
            </span>
          </div>

          <Link
            to={eventUrl}
            aria-label={`${t('cards.viewDetails')} - ${title}`}
            title={t('cards.viewDetails')}
            className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-[colors,transform] active:scale-95 sm:h-12 sm:w-12 ${
              highlighted
                ? 'bg-[#D8B979] text-[#052E23] hover:bg-[#C9A96E]'
                : 'bg-[#F1F5F9] text-[#111827] hover:bg-[#D8B979] hover:text-[#052E23]'
            }`}
          >
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
