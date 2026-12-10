import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { publicApi } from '../services/api';
import { DistrictCard, StateCard } from '../components/StateCard';
import { EmptyState, ErrorState, LoadingState } from '../components/UIStates';
import { UpcomingIjtemaCard } from '../components/UpcomingIjtemaCard';
import { OngoingIjtemaCard } from '../components/OngoingIjtemaCard';
import { CompletedIjtemaCard } from '../components/CompletedIjtemaCard';

export function StatesPage() {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'state' | 'union_territory'>('all');

  useEffect(() => {
    document.title = 'States and Union Territories | Ijtema India';
  }, []);

  const statesQuery = useQuery({
    queryKey: ['public-states'],
    queryFn: () => publicApi.getStates(),
  });

  const states = (statesQuery.data?.data ?? []).filter((s) => {
    const matchesSearch = !query.trim() || s.name.toLowerCase().includes(query.toLowerCase());
    const matchesType = typeFilter === 'all' || s.type === typeFilter;
    return matchesSearch && matchesType;
  });

  return (
    <div className="mx-auto max-w-[1280px] space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <div>
        <h1 className="text-2xl font-bold text-[#111827] sm:text-3xl">
          State-wise Ijtema Directory
        </h1>
        <p className="mt-1 text-sm text-[#475569]">
          Select any Indian state or union territory to view districts and scheduled gatherings.
        </p>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:flex-row">
        <div className="flex-1">
          <label htmlFor="state-search" className="sr-only">
            Search state or union territory
          </label>
          <input
            id="state-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search state or union territory..."
            className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3.5 text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {(['all', 'state', 'union_territory'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`min-h-[44px] rounded-xl border px-3.5 text-xs font-semibold ${
                typeFilter === t
                  ? 'border-[#064E3B] bg-[#064E3B] text-white'
                  : 'border-[#E2E8F0] bg-white text-[#475569]'
              }`}
            >
              {t === 'all' ? 'All (36)' : t === 'state' ? 'States' : 'Union Territories'}
            </button>
          ))}
        </div>
      </div>

      {statesQuery.isLoading && <LoadingState />}
      {statesQuery.isError && <ErrorState onRetry={() => void statesQuery.refetch()} />}

      {!statesQuery.isLoading && states.length === 0 && (
        <EmptyState
          title="No matching states found"
          description="Try clearing the search query."
          actionLabel="Reset search"
          onAction={() => {
            setQuery('');
            setTypeFilter('all');
          }}
        />
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {states.map((st) => (
          <StateCard key={st._id} state={st} />
        ))}
      </div>
    </div>
  );
}

export function StateDetailPage() {
  const { slug = '' } = useParams();
  const stateQuery = useQuery({
    queryKey: ['public-state-detail', slug],
    queryFn: () => publicApi.getStateBySlug(slug),
    enabled: Boolean(slug),
  });

  const payload = stateQuery.data?.data;

  useEffect(() => {
    if (payload?.state) {
      document.title = `${payload.state.name} Ijtema Gatherings | Ijtema India`;
    }
  }, [payload]);

  if (stateQuery.isLoading) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6">
        <LoadingState />
      </div>
    );
  }

  if (stateQuery.isError || !payload) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6">
        <ErrorState onRetry={() => void stateQuery.refetch()} />
      </div>
    );
  }

  const { state, districts, events } = payload;

  return (
    <div className="mx-auto max-w-[1280px] space-y-8 px-4 py-6 sm:px-6 sm:py-8">
      <div>
        <Link
          to="/states"
          className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[#064E3B] hover:underline"
        >
          Back to all states
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-[#111827] sm:text-3xl">
          {state.name} Ijtema Gatherings
        </h1>
        <p className="mt-1 text-sm text-[#475569]">
          {districts.length} configured districts and {events.length} published listings.
        </p>
      </div>

      {districts.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-[#111827]">Districts in {state.name}</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {districts.map((d) => (
              <DistrictCard key={d._id} district={{ ...d, state }} />
            ))}
          </div>
        </section>
      )}

      <section className="space-y-4">
        <h2 className="text-lg font-bold text-[#111827]">Events in {state.name}</h2>
        {events.length === 0 ? (
          <EmptyState
            title={`No published Ijtema in ${state.name} yet`}
            description="Check the All Ijtema directory or upcoming announcements for updates."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {events.map((ev) => {
              const lc = ev.computedStatus.lifecycleStatus;
              if (lc === 'ongoing') return <OngoingIjtemaCard key={ev._id} event={ev} />;
              if (lc === 'completed') return <CompletedIjtemaCard key={ev._id} event={ev} />;
              return <UpcomingIjtemaCard key={ev._id} event={ev} />;
            })}
          </div>
        )}
      </section>
    </div>
  );
}
