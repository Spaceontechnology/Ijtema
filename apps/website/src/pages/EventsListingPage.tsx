import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { publicApi } from '../services/api';
import { CompletedIjtemaCard } from '../components/CompletedIjtemaCard';
import { EventFilters, type FilterValues } from '../components/EventFilters';
import { OngoingIjtemaCard } from '../components/OngoingIjtemaCard';
import { EmptyState, ErrorState, LoadingState } from '../components/UIStates';
import { UpcomingIjtemaCard } from '../components/UpcomingIjtemaCard';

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

  useEffect(() => {
    document.title = 'All Ijtema Gatherings | Ijtema India';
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
    <div className="mx-auto max-w-[1280px] space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827] sm:text-3xl">
            All Ijtema Gatherings
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Browse ongoing, upcoming, and completed Ijtema events across India in IST.
          </p>
        </div>
        {meta?.total !== undefined && (
          <p className="text-sm font-semibold text-[#064E3B]">
            {meta.total} {meta.total === 1 ? 'listing' : 'listings'} found
          </p>
        )}
      </div>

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
                  : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#064E3B] hover:text-[#111827]'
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
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="cat-filter" className="mb-1 block text-xs font-semibold text-[#475569]">
            Category
          </label>
          <select
            id="cat-filter"
            value={activeCategory}
            onChange={(e) => updateParams({ category: e.target.value })}
            className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm text-[#111827]"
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
            className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm text-[#111827]"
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
            className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm text-[#111827]"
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
            className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm text-[#111827]"
          >
            <option value="date_asc">Earliest Start Date</option>
            <option value="date_desc">Latest Start Date</option>
            <option value="priority">Featured Priority</option>
          </select>
        </div>
      </div>

      {/* Results */}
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((ev) => {
            const lc = ev.computedStatus.lifecycleStatus;
            if (lc === 'ongoing') return <OngoingIjtemaCard key={ev._id} event={ev} />;
            if (lc === 'completed') return <CompletedIjtemaCard key={ev._id} event={ev} />;
            return <UpcomingIjtemaCard key={ev._id} event={ev} />;
          })}
        </div>
      )}

      {/* Pagination */}
      {meta && (meta.totalPages ?? 1) > 1 && (
        <nav aria-label="Pagination" className="flex flex-wrap items-center justify-center gap-2 pt-4">
          <button
            type="button"
            disabled={activePage <= 1}
            onClick={() => updateParams({ page: String(activePage - 1) })}
            className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#111827] disabled:opacity-50"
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
            className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#111827] disabled:opacity-50"
          >
            Next
          </button>
        </nav>
      )}
    </div>
  );
}
