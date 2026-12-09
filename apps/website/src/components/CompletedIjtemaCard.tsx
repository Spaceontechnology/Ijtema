import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { IjtemaEventDTO } from '@ijtema/shared';
import { buildEventPath } from '../utils/calendar';
import { getEventCardImage } from '../utils/cardVisuals';
import { EventStatus } from './EventStatus';

export function CompletedIjtemaCard({ event }: { event: IjtemaEventDTO }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as keyof NonNullable<IjtemaEventDTO['translations']>;
  const localized = event.translations?.[lang];
  const title = localized?.title?.trim() || event.title;
  const summary = localized?.summary?.trim() || event.summary;
  const districtName = typeof event.district === 'object' ? event.district.name : '';
  const stateName = typeof event.state === 'object' ? event.state.name : '';
  const eventUrl = buildEventPath(event);
  const { src } = getEventCardImage(event);

  return (
    <article className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white transition-colors hover:border-[#064E3B]/45">
      <Link to={eventUrl} className="relative block aspect-[21/9] w-full overflow-hidden bg-[#E8F5EC] sm:aspect-[16/10]">
        <img
          src={src}
          alt={title}
          width={640}
          height={400}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="absolute left-3.5 top-3.5">
          <EventStatus
            status={event.computedStatus.lifecycleStatus}
            isSampleData={event.isSampleData}
            isVerified={false}
          />
        </div>
      </Link>

      <div className="flex flex-1 flex-col justify-between p-6">
        <div>
          <h3 className="break-words text-xl font-bold leading-snug text-[#111827]">
            <Link to={eventUrl} className="hover:text-[#064E3B] hover:underline">
              {title}
            </Link>
          </h3>

          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#475569]">
            {summary}
          </p>

          <ul className="mt-4 space-y-2 text-sm font-medium text-[#334155]">
            <li className="flex items-center gap-2">
              <ArrowUpRight className="h-4 w-4 shrink-0 text-[#064E3B]" aria-hidden="true" />
              <span className="truncate">
                {districtName}, {stateName}
              </span>
            </li>
            <li className="flex items-center gap-2">
              <ArrowUpRight className="h-4 w-4 shrink-0 text-[#064E3B]" aria-hidden="true" />
              <span className="truncate">{event.venueName}</span>
            </li>
            <li className="flex items-center gap-2">
              <ArrowUpRight className="h-4 w-4 shrink-0 text-[#064E3B]" aria-hidden="true" />
              <span>
                {event.computedStatus.totalDays}{' '}
                {event.computedStatus.totalDays === 1 ? 'Day' : 'Days'} Archive
              </span>
            </li>
          </ul>
        </div>

        <div className="mt-6 flex items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
          <div className="min-w-0">
            <span className="block text-xs font-medium text-[#475569]">Completed</span>
            <span className="block truncate text-base font-bold text-[#111827] sm:text-lg">
              {event.computedStatus.istDateRangeLabel}
            </span>
          </div>

          <Link
            to={eventUrl}
            aria-label={`${t('cards.viewDetails')} - ${title}`}
            title={t('cards.viewDetails')}
            className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#F1F5F9] text-[#111827] transition-colors hover:bg-[#064E3B] hover:text-white"
          >
            <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
