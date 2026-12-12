import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { publicApi } from '../services/api';
import { DistrictCard, StateCard } from '../components/StateCard';
import { PageHeader } from '../components/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '../components/UIStates';
import { UpcomingIjtemaCard } from '../components/UpcomingIjtemaCard';
import { OngoingIjtemaCard } from '../components/OngoingIjtemaCard';
import { CompletedIjtemaCard } from '../components/CompletedIjtemaCard';
import { usePageSeo } from '../utils/seo';

export function StatesPage() {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'state' | 'union_territory'>('all');

  usePageSeo({
    title: 'State-wise Tablighi Jamaat Ijtema Directory India | Ijtema India',
    description:
      'Browse Tablighi Jamaat Ijtema dates, district schedules, and venues across all 36 Indian states and union territories.',
    canonicalPath: '/states',
  });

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
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'States & UTs' }]}
        title="State-wise Ijtema Directory"
        description="Select any Indian state or union territory to view districts and scheduled gatherings."
      />

      <section aria-label="Filter states" className="border-b border-[#E2E8F0] bg-white py-5">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-3 px-4 sm:flex-row sm:px-6">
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
              className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAF9] px-3.5 text-sm text-[#111827] focus:border-[#064E3B] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {(['all', 'state', 'union_territory'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`min-h-[44px] rounded-xl border px-3.5 text-xs font-semibold sm:text-sm ${
                  typeFilter === t
                    ? 'border-[#064E3B] bg-[#064E3B] text-white'
                    : 'border-[#CBD5E1] bg-[#F8FAF9] text-[#334155] hover:border-[#064E3B] hover:bg-white'
                }`}
              >
                {t === 'all' ? 'All (36)' : t === 'state' ? 'States' : 'Union Territories'}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section aria-label="States grid" className="bg-[#F8FAF9] py-8 sm:py-10">
        <div className="mx-auto max-w-[1280px] space-y-6 px-4 sm:px-6">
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
      </section>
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

  usePageSeo({
    title: payload?.state
      ? `${payload.state.name} Tablighi Jamaat Ijtema Dates & Venues | Ijtema India`
      : 'State Tablighi Jamaat Ijtema | Ijtema India',
    description: payload?.state
      ? `View upcoming, ongoing, and completed Tablighi Jamaat Ijtema gatherings, districts, and venues in ${payload.state.name}.`
      : 'State-wise Tablighi Jamaat Ijtema gatherings and IST schedules.',
    canonicalPath: `/states/${slug}`,
  });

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
    <div>
      <PageHeader
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'States', to: '/states' },
          { label: state.name },
        ]}
        title={`${state.name} Ijtema Gatherings`}
        description={`${districts.length} configured districts and ${events.length} published listings.`}
        actions={
          <Link
            to="/states"
            className="inline-flex min-h-[44px] items-center rounded-xl border border-[#064E3B]/25 bg-white px-4 text-sm font-semibold text-[#064E3B] hover:border-[#064E3B]"
          >
            Back to all states
          </Link>
        }
      />

      {districts.length > 0 && (
        <section className="border-b border-[#E2E8F0] bg-white py-7 sm:py-9">
          <div className="mx-auto max-w-[1280px] space-y-4 px-4 sm:px-6">
            <h2 className="text-xl font-bold text-[#111827]">Districts in {state.name}</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {districts.map((d) => (
                <DistrictCard key={d._id} district={{ ...d, state }} />
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="bg-[#F8FAF9] py-8 sm:py-10">
        <div className="mx-auto max-w-[1280px] space-y-4 px-4 sm:px-6">
          <h2 className="text-xl font-bold text-[#111827]">Events in {state.name}</h2>
          {events.length === 0 ? (
            <EmptyState
              title={`No published Ijtema in ${state.name} yet`}
              description="Check the All Ijtema directory or upcoming announcements for updates."
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {events.map((ev) => {
                const lc = ev.computedStatus.lifecycleStatus;
                if (lc === 'ongoing') return <OngoingIjtemaCard key={ev._id} event={ev} />;
                if (lc === 'completed') return <CompletedIjtemaCard key={ev._id} event={ev} />;
                return <UpcomingIjtemaCard key={ev._id} event={ev} highlighted={Boolean(ev.isFeatured)} />;
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
