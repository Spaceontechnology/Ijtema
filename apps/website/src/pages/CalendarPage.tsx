import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, List } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { APP_TIMEZONE } from '@ijtema/shared';
import { publicApi } from '../services/api';
import { EventStatus } from '../components/EventStatus';
import { PageHeader } from '../components/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '../components/UIStates';
import { buildEventPath } from '../utils/calendar';
import { usePageSeo } from '../utils/seo';

dayjs.extend(utc);
dayjs.extend(timezone);

export function CalendarPage() {
  const nowIst = dayjs().tz(APP_TIMEZONE);
  const [year, setYear] = useState(nowIst.year());
  const [month, setMonth] = useState(nowIst.month() + 1);
  const [viewMode, setViewMode] = useState<'month' | 'list'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 640 ? 'list' : 'month',
  );

  usePageSeo({
    title: 'Tablighi Jamaat Ijtema Calendar 2026 (IST) | Ijtema India',
    description:
      'Monthly schedule and calendar of upcoming and ongoing Tablighi Jamaat Ijtema gatherings across India in Indian Standard Time (IST).',
    canonicalPath: '/calendar',
  });

  const calendarQuery = useQuery({
    queryKey: ['public-calendar', year, month],
    queryFn: () => publicApi.getCalendar(year, month),
  });

  const events = calendarQuery.data?.data?.events ?? [];
  const monthStart = dayjs.tz(`${year}-${String(month).padStart(2, '0')}-01`, APP_TIMEZONE);
  const daysInMonth = monthStart.daysInMonth();
  const startWeekday = monthStart.day(); // 0=Sun

  const goPrev = () => {
    if (month === 1) {
      setYear((y) => y - 1);
      setMonth(12);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const goNext = () => {
    if (month === 12) {
      setYear((y) => y + 1);
      setMonth(1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const cells: Array<number | null> = [
    ...Array(startWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const eventsOnDay = (dayNum: number) => {
    const dayStart = monthStart.date(dayNum).startOf('day').valueOf();
    const dayEnd = monthStart.date(dayNum).endOf('day').valueOf();
    return events.filter((ev) => {
      const s = new Date(ev.startDateTime).getTime();
      const e = new Date(ev.endDateTime).getTime();
      return s <= dayEnd && e >= dayStart;
    });
  };

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Calendar' }]}
        title="Ijtema Calendar"
        description="Monthly schedule in Indian Standard Time (IST)."
        actions={
          <div className="grid w-full grid-cols-2 rounded-xl border border-[#CBD5E1] bg-white p-1 sm:inline-flex sm:w-auto">
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold sm:whitespace-nowrap sm:px-3.5 sm:text-sm ${
                viewMode === 'month' ? 'bg-[#064E3B] text-white' : 'text-[#334155]'
              }`}
            >
              <CalendarIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Month View</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold sm:whitespace-nowrap sm:px-3.5 sm:text-sm ${
                viewMode === 'list' ? 'bg-[#064E3B] text-white' : 'text-[#334155]'
              }`}
            >
              <List className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Accessible List</span>
            </button>
          </div>
        }
      />

      <div className="bg-[#F8FAF9] py-7 sm:py-9">
        <div className="mx-auto max-w-[1280px] space-y-6 px-4 sm:px-6">
          {/* Month Switcher */}
          <div className="flex items-center justify-between rounded-2xl border border-[#CBD5E1]/90 bg-white p-4">
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous month"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#CBD5E1] hover:border-[#064E3B] hover:bg-[#F8FAF9]"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <h2 className="text-lg font-bold text-[#111827] sm:text-xl">
              {monthStart.format('MMMM YYYY')}
            </h2>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next month"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#CBD5E1] hover:border-[#064E3B] hover:bg-[#F8FAF9]"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {calendarQuery.isLoading && <LoadingState />}
          {calendarQuery.isError && <ErrorState onRetry={() => void calendarQuery.refetch()} />}

          {!calendarQuery.isLoading && !calendarQuery.isError && viewMode === 'month' && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#475569] md:hidden">
                Swipe horizontally to view all days, or switch to Accessible List above.
              </p>
              <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white p-3 sm:p-4">
                <div className="min-w-[640px]">
                  <div className="grid grid-cols-7 border-b border-[#E2E8F0] pb-2 text-center text-xs font-bold text-[#475569]">
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                      <div key={d}>{d}</div>
                    ))}
                  </div>
                  <div className="mt-2 grid grid-cols-7 gap-1.5">
                    {cells.map((dayNum, idx) => {
                      if (!dayNum) {
                        return <div key={`empty-${idx}`} className="min-h-[88px] rounded-xl bg-[#F8FAF9]" />;
                      }
                      const dayEvents = eventsOnDay(dayNum);
                      return (
                        <div
                          key={dayNum}
                          className="min-h-[88px] rounded-xl border border-[#E2E8F0] bg-white p-2"
                        >
                          <div className="text-xs font-bold text-[#475569]">{dayNum}</div>
                          <div className="mt-1 space-y-1">
                            {dayEvents.map((ev) => (
                              <Link
                                key={ev._id}
                                to={buildEventPath(ev)}
                                className={`block truncate rounded-md px-1.5 py-1 text-[11px] font-semibold ${
                                  ev.computedStatus.lifecycleStatus === 'ongoing'
                                    ? 'bg-red-50 text-[#B91C1C]'
                                    : 'bg-[#E8F5EC] text-[#064E3B]'
                                }`}
                                title={ev.title}
                              >
                                {ev.title}
                              </Link>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Monthly Events List Band */}
      {!calendarQuery.isLoading && !calendarQuery.isError && (viewMode === 'list' || viewMode === 'month') && (
        <section
          aria-label="Monthly events list"
          className="border-t border-[#E2E8F0] bg-white py-8 sm:py-10"
        >
          <div className="mx-auto max-w-[1280px] space-y-4 px-4 sm:px-6">
            <h3 className="text-xl font-bold text-[#111827]">
              Events in {monthStart.format('MMMM YYYY')}
            </h3>
            {events.length === 0 ? (
              <EmptyState
                title={`No gatherings scheduled for ${monthStart.format('MMMM YYYY')}`}
                description="Use the previous or next month buttons to browse other months."
              />
            ) : (
              <div className="space-y-3">
                {events.map((ev) => (
                  <div
                    key={ev._id}
                    className="flex flex-col gap-3 rounded-2xl border border-[#CBD5E1]/90 bg-[#F8FAF9] p-4 transition-colors hover:border-[#064E3B]/45 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                  >
                    <div className="min-w-0 space-y-1">
                      <EventStatus
                        status={ev.computedStatus.lifecycleStatus}
                        isSampleData={ev.isSampleData}
                      />
                      <h4 className="break-words text-base font-bold text-[#111827]">
                        <Link to={buildEventPath(ev)} className="hover:text-[#064E3B] hover:underline">
                          {ev.title}
                        </Link>
                      </h4>
                      <p className="break-words text-sm text-[#475569]">
                        {ev.computedStatus.istDateRangeLabel} · {ev.venueName}
                      </p>
                    </div>
                    <Link
                      to={buildEventPath(ev)}
                      className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center rounded-xl bg-[#064E3B] px-4 text-sm font-semibold text-white hover:bg-[#047857] sm:w-auto"
                    >
                      View Details
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
