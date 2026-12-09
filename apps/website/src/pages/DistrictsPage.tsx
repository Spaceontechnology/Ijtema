import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { publicApi } from '../services/api';
import { CompletedIjtemaCard } from '../components/CompletedIjtemaCard';
import { OngoingIjtemaCard } from '../components/OngoingIjtemaCard';
import { DistrictCard } from '../components/StateCard';
import { EmptyState, ErrorState, LoadingState } from '../components/UIStates';
import { UpcomingIjtemaCard } from '../components/UpcomingIjtemaCard';

export function DistrictsPage() {
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('');

  useEffect(() => {
    document.title = 'District-wise Ijtema Directory | Ijtema India';
  }, []);

  const districtsQuery = useQuery({
    queryKey: ['public-districts'],
    queryFn: () => publicApi.getDistricts(),
  });
  const statesQuery = useQuery({
    queryKey: ['public-states'],
    queryFn: () => publicApi.getStates(),
  });

  const districts = (districtsQuery.data?.data ?? []).filter((d) => {
    const matchName = !search.trim() || d.name.toLowerCase().includes(search.toLowerCase());
    const stSlug = typeof d.state === 'object' ? d.state.slug : '';
    const matchState = !stateFilter || stSlug === stateFilter;
    return matchName && matchState;
  });

  return (
    <div className="mx-auto max-w-[1280px] space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <div>
        <h1 className="text-2xl font-bold text-[#111827] sm:text-3xl">
          District-wise Ijtema Directory
        </h1>
        <p className="mt-1 text-sm text-[#475569]">
          Browse districts across India with active or upcoming Ijtema gatherings.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:grid-cols-2">
        <div>
          <label htmlFor="district-search" className="mb-1 block text-xs font-semibold text-[#475569]">
            Search district
          </label>
          <input
            id="district-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Type district name..."
            className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3.5 text-sm"
          />
        </div>
        <div>
          <label htmlFor="district-state-filter" className="mb-1 block text-xs font-semibold text-[#475569]">
            Filter by state
          </label>
          <select
            id="district-state-filter"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
          >
            <option value="">All States</option>
            {(statesQuery.data?.data ?? []).map((s) => (
              <option key={s._id} value={s.slug}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {districtsQuery.isLoading && <LoadingState />}
      {districtsQuery.isError && <ErrorState onRetry={() => void districtsQuery.refetch()} />}

      {!districtsQuery.isLoading && districts.length === 0 && (
        <EmptyState
          title="No matching districts"
          description="Try clearing your search or selecting a different state."
          actionLabel="Clear filters"
          onAction={() => {
            setSearch('');
            setStateFilter('');
          }}
        />
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {districts.map((d) => (
          <DistrictCard key={d._id} district={d} />
        ))}
      </div>
    </div>
  );
}

export function DistrictDetailPage() {
  const { slug = '' } = useParams();
  const query = useQuery({
    queryKey: ['public-district-detail', slug],
    queryFn: () => publicApi.getDistrictEvents(slug),
    enabled: Boolean(slug),
  });

  const payload = query.data?.data;

  useEffect(() => {
    if (payload?.district) {
      document.title = `${payload.district.name} Ijtema | Ijtema India`;
    }
  }, [payload]);

  if (query.isLoading) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6">
        <LoadingState />
      </div>
    );
  }

  if (query.isError || !payload) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6">
        <ErrorState onRetry={() => void query.refetch()} />
      </div>
    );
  }

  const { district, events } = payload;
  const stateObj = typeof district.state === 'object' ? district.state : null;

  return (
    <div className="mx-auto max-w-[1280px] space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <div>
        <div className="flex gap-3 text-sm font-semibold text-[#064E3B]">
          <Link to="/districts" className="hover:underline">
            All Districts
          </Link>
          {stateObj && (
            <Link to={`/states/${stateObj.slug}`} className="hover:underline">
              {stateObj.name}
            </Link>
          )}
        </div>
        <h1 className="mt-2 text-2xl font-bold text-[#111827] sm:text-3xl">
          {district.name} District Ijtema
        </h1>
      </div>

      {events.length === 0 ? (
        <EmptyState
          title={`No Ijtema currently listed in ${district.name}`}
          description="Explore nearby districts or view all India listings."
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
    </div>
  );
}
