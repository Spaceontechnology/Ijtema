import { ArrowRight, Calendar, MapPin, Navigation } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { IjtemaEventDTO } from '@ijtema/shared';
import { buildDirectionsUrl, buildEventPath } from '../utils/calendar';
import { getEventCardImage } from '../utils/cardVisuals';
import { useLiveEventStatus } from './EventCountdown';
import { EventProgress } from './EventProgress';
import { EventStatus } from './EventStatus';

export function OngoingIjtemaCard({
  event,
  layout = 'vertical',
}: {
  event: IjtemaEventDTO;
  layout?: 'vertical' | 'spotlight';
}) {
  const { t, i18n } = useTranslation();
  const live = useLiveEventStatus(event);
  const lang = i18n.language as keyof NonNullable<IjtemaEventDTO['translations']>;
  const localized = event.translations?.[lang];

  const title = localized?.title?.trim() || event.title;
  const summary = localized?.summary?.trim() || event.summary;
  const districtName = typeof event.district === 'object' ? event.district.name : '';
  const stateName = typeof event.state === 'object' ? event.state.name : '';

  const eventUrl = buildEventPath(event);
  const directionsUrl = buildDirectionsUrl(event);
  const { src } = getEventCardImage(event);
  const isSpotlight = layout === 'spotlight';

  return (
    <article
      className={`group flex min-w-0 overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white transition-colors hover:border-[#064E3B]/50 ${
        isSpotlight ? 'flex-col md:flex-row' : 'flex-col'
      }`}
    >
      <div
        className={`relative shrink-0 overflow-hidden bg-[#E8F5EC] ${
          isSpotlight
            ? 'aspect-[21/9] w-full md:aspect-auto md:w-[340px] lg:w-[420px]'
            : 'aspect-[21/9] w-full sm:aspect-[16/10]'
        }`}
      >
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
            {t('cards.dayProgress', {
              current: live.currentDay ?? 1,
              total: live.totalDays,
            })}
          </span>
        </div>
      </div>

      <div
        className={`flex min-w-0 flex-1 flex-col justify-between ${
          isSpotlight ? 'p-4 sm:p-6 lg:p-7' : 'p-3.5 sm:p-6'
        }`}
      >
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <EventStatus
              status={live.lifecycleStatus}
              isSampleData={event.isSampleData}
              isVerified={event.isVerified}
            />
          </div>

          <h3 className="mt-2 break-words text-lg font-bold leading-snug text-[#111827] sm:mt-2.5 sm:text-2xl">
            <Link to={eventUrl} className="hover:text-[#064E3B] hover:underline">
              {title}
            </Link>
          </h3>

          <p className="mt-1 line-clamp-1 text-sm leading-relaxed text-[#475569] sm:mt-1.5 sm:line-clamp-2">
            {summary}
          </p>

          <div
            className={`mt-3 grid gap-2 text-sm font-medium text-[#334155] ${
              isSpotlight ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
            }`}
          >
            <p className="flex min-w-0 items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0 text-[#064E3B]" aria-hidden="true" />
              <span className="truncate">
                {districtName}, {stateName}
              </span>
            </p>
            <p className="flex min-w-0 items-center gap-2">
              <Calendar className="h-4 w-4 shrink-0 text-[#064E3B]" aria-hidden="true" />
              <span className="truncate">{live.istDateRangeLabel}</span>
            </p>
          </div>

          <div className="mt-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] p-3.5 sm:p-4">
            {live.currentSession && (
              <p className="mb-2 text-sm font-medium text-[#111827]">
                <span className="font-bold text-[#064E3B]">{t('cards.currentProgramme')}:</span>{' '}
                {live.currentSession.title}{' '}
                <span className="text-xs text-[#475569]">
                  ({live.currentSession.startTime} - {live.currentSession.endTime} IST)
                </span>
              </p>
            )}
            <EventProgress
              currentDay={live.currentDay}
              totalDays={live.totalDays}
              percentage={live.progressPercentage}
            />
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2 border-t border-[#E2E8F0] pt-3.5 sm:mt-5 sm:flex-row sm:items-center sm:gap-2.5 sm:pt-4">
          <Link
            to={`${eventUrl}?tab=programme`}
            className={`inline-flex min-h-[46px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#064E3B] font-bold text-white transition-[colors,transform] active:scale-[0.98] hover:bg-[#047857] sm:min-h-[48px] ${
              isSpotlight ? 'px-5 text-sm sm:text-base' : 'flex-1 px-3.5 text-sm'
            }`}
          >
            <span>{t('cards.viewLiveProgramme')}</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex min-h-[46px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#CBD5E1] bg-white font-semibold text-[#111827] transition-[colors,transform] active:scale-[0.98] hover:border-[#064E3B] hover:text-[#064E3B] sm:min-h-[48px] ${
              isSpotlight ? 'px-5 text-sm' : 'px-3.5 text-sm'
            }`}
          >
            <Navigation className="h-4 w-4 shrink-0 text-[#064E3B]" aria-hidden="true" />
            <span>{t('cards.getDirections')}</span>
          </a>
        </div>
      </div>
    </article>
  );
}
