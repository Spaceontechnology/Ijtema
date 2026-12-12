import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { publicApi } from '../services/api';
import { CompletedIjtemaCard } from '../components/CompletedIjtemaCard';
import { EventFilters, type FilterValues } from '../components/EventFilters';
import { OngoingIjtemaCard } from '../components/OngoingIjtemaCard';
import { PageHeader } from '../components/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '../components/UIStates';
import { UpcomingIjtemaCard } from '../components/UpcomingIjtemaCard';
import { usePageSeo } from '../utils/seo';

const TABS = [
  { key: 'all', label: 'All' },
  { key: 'ongoing', label: 'Ongoing' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'completed', label: 'Completed' },
];

export function EventsListingPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [draftFilters, setDraftFilters] = useState<FilterValues>({
    q: searchParams.get('q') ?? '',
    state: searchParams.get('state') ?? '',
    district: searchParams.get('district') ?? '',
    status: searchParams.get('status') ?? 'all',
  });

  const activeCategory = searchParams.get('category') ?? '';
  const activeDateFrom = searchParams.get('dateFrom') ?? '';
  const activeDateTo = searchParams.get('dateTo') ?? '';
  const activeSort = searchParams.get('sort') ?? 'date_asc';
  const activePage = Number(searchParams.get('page') ?? '1') || 1;
  const activeStatus = searchParams.get('status') ?? 'all';

  usePageSeo({
    title: 'All Tablighi Jamaat Ijtema Gatherings in India 2026 | Ijtema India',
    description:
      'Search ongoing, upcoming, and completed Tablighi Jamaat Ijtema gatherings across Indian states and districts with live IST schedules and venue directions.',
    canonicalPath: '/ijtema',
  });

  useEffect(() => {
    setDraftFilters({
      q: searchParams.get('q') ?? '',
      state: searchParams.get('state') ?? '',
      district: searchParams.get('district') ?? '',
      status: searchParams.get('status') ?? 'all',
    });
  }, [searchParams]);

  const statesQuery = useQuery({
    queryKey: ['public-states'],
    queryFn: () => publicApi.getStates(),
  });
  const categoriesQuery = useQuery({
    queryKey: ['public-categories'],
    queryFn: () => publicApi.getCategories(),
  });

  const eventsQuery = useQuery({
    queryKey: [
      'public-events',
      searchParams.get('q') ?? '',
      searchParams.get('state') ?? '',
      searchParams.get('district') ?? '',
      activeStatus,
      activeCategory,
      activeDateFrom,
      activeDateTo,
      activeSort,
      activePage,
    ],
    queryFn: () =>
      publicApi.getEvents({
        q: searchParams.get('q') ?? undefined,
        state: searchParams.get('state') ?? undefined,
        district: searchParams.get('district') ?? undefined,
        status: activeStatus,
        category: activeCategory || undefined,
        dateFrom: activeDateFrom || undefined,
        dateTo: activeDateTo || undefined,
        sort: activeSort,
        page: activePage,
        limit: 9,
      }),
  });

  const updateParams = (updates: Record<string, string | undefined>) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([k, v]) => {
      if (!v || v === 'all') next.delete(k);
      else next.set(k, v);
    });
    if (!('page' in updates)) next.delete('page');
    setSearchParams(next);
  };

  const applyDraftFilters = () => {
    const next = new URLSearchParams(searchParams);
    if (draftFilters.q.trim()) next.set('q', draftFilters.q.trim());
    else next.delete('q');
    if (draftFilters.state) next.set('state', draftFilters.state);
    else next.delete('state');
    if (draftFilters.district) next.set('district', draftFilters.district);
    else next.delete('district');
    if (draftFilters.status && draftFilters.status !== 'all') next.set('status', draftFilters.status);
    else next.delete('status');
    next.delete('page');
    setSearchParams(next);
  };

  const clearAll = () => {
    setDraftFilters({ q: '', state: '', district: '', status: 'all' });
    setSearchParams({});
  };

  const events = eventsQuery.data?.data ?? [];
  const meta = eventsQuery.data?.meta;
  const states = statesQuery.data?.data ?? [];
  const categories = categoriesQuery.data?.data ?? [];

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'All Ijtema' }]}
        title="All Ijtema Gatherings"
        description="Browse ongoing, upcoming, and completed Ijtema events across India in IST."
        actions={
          meta?.total !== undefined ? (
            <span className="inline-flex min-h-[40px] items-center rounded-xl border border-[#064E3B]/20 bg-white px-4 py-1.5 text-sm font-bold text-[#064E3B]">
              {meta.total} {meta.total === 1 ? 'listing' : 'listings'} found
            </span>
          ) : null
        }
      />

      <section aria-label="Filter gatherings" className="border-b border-[#E2E8F0] bg-white py-5 sm:py-6">
        <div className="mx-auto max-w-[1280px] space-y-4 px-4 sm:px-6">
          {/* Status Tabs */}
          <div
            role="tablist"
            aria-label="Event status tabs"
            className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
          >
            {TABS.map((tab) => {
              const selected = activeStatus === tab.key;
              return (
                <button
                  key={tab.key}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  onClick={() => updateParams({ status: tab.key })}
                  className={`min-h-[44px] rounded-xl border px-4 py-2 text-sm font-semibold transition-colors ${
                    selected
                      ? 'border-[#064E3B] bg-[#064E3B] text-white'
                      : 'border-[#E2E8F0] bg-[#F8FAF9] text-[#334155] hover:border-[#064E3B] hover:bg-white hover:text-[#111827]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Primary Filters */}
          <EventFilters
            values={draftFilters}
            states={states}
            onChange={setDraftFilters}
            onSubmit={applyDraftFilters}
            onClear={clearAll}
          />

          {/* Secondary Filters: Category, Date Range, Sort */}
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAF9] p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="cat-filter" className="mb-1 block text-xs font-semibold text-[#475569]">
                Category
              </label>
              <select
                id="cat-filter"
                value={activeCategory}
                onChange={(e) => updateParams({ category: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#111827]"
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c._id} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="date-from" className="mb-1 block text-xs font-semibold text-[#475569]">
                From Date (IST)
              </label>
              <input
                id="date-from"
                type="date"
                value={activeDateFrom}
                onChange={(e) => updateParams({ dateFrom: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#111827]"
              />
            </div>

            <div>
              <label htmlFor="date-to" className="mb-1 block text-xs font-semibold text-[#475569]">
                To Date (IST)
              </label>
              <input
                id="date-to"
                type="date"
                value={activeDateTo}
                onChange={(e) => updateParams({ dateTo: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#111827]"
              />
            </div>

            <div>
              <label htmlFor="sort-select" className="mb-1 block text-xs font-semibold text-[#475569]">
                Sort Order
              </label>
              <select
                id="sort-select"
                value={activeSort}
                onChange={(e) => updateParams({ sort: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm text-[#111827]"
              >
                <option value="date_asc">Earliest Start Date</option>
                <option value="date_desc">Latest Start Date</option>
                <option value="priority">Featured Priority</option>
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* Results Band */}
      <section aria-label="Gathering results" className="bg-[#F8FAF9] py-8 sm:py-10">
        <div className="mx-auto max-w-[1280px] space-y-6 px-4 sm:px-6">
          {eventsQuery.isLoading && <LoadingState />}
          {eventsQuery.isError && (
            <ErrorState
              message={(eventsQuery.error as Error)?.message}
              onRetry={() => void eventsQuery.refetch()}
            />
          )}

          {!eventsQuery.isLoading && !eventsQuery.isError && events.length === 0 && (
            <EmptyState
              title="No Ijtema events match your filters"
              description="Try clearing the state, district, or date filters to view all published gatherings."
              actionLabel="Clear all filters"
              onAction={clearAll}
            />
          )}

          {events.length > 0 && (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {events.map((ev) => {
                const lc = ev.computedStatus.lifecycleStatus;
                if (lc === 'ongoing') return <OngoingIjtemaCard key={ev._id} event={ev} />;
                if (lc === 'completed') return <CompletedIjtemaCard key={ev._id} event={ev} />;
                return <UpcomingIjtemaCard key={ev._id} event={ev} highlighted={Boolean(ev.isFeatured)} />;
              })}
            </div>
          )}

          {/* Pagination */}
          {meta && (meta.totalPages ?? 1) > 1 && (
            <nav aria-label="Pagination" className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <button
                type="button"
                disabled={activePage <= 1}
                onClick={() => updateParams({ page: String(activePage - 1) })}
                className="min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#111827] hover:border-[#064E3B] disabled:opacity-50"
              >
                Previous
              </button>
              <span className="px-3 text-sm font-medium text-[#475569]">
                Page {activePage} of {meta.totalPages}
              </span>
              <button
                type="button"
                disabled={activePage >= (meta.totalPages ?? 1)}
                onClick={() => updateParams({ page: String(activePage + 1) })}
                className="min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#111827] hover:border-[#064E3B] disabled:opacity-50"
              >
                Next
              </button>
            </nav>
          )}
        </div>
      </section>
    </div>
  );
}
