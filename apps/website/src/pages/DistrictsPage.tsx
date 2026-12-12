import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { publicApi } from '../services/api';
import { CompletedIjtemaCard } from '../components/CompletedIjtemaCard';
import { OngoingIjtemaCard } from '../components/OngoingIjtemaCard';
import { DistrictCard } from '../components/StateCard';
import { PageHeader } from '../components/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '../components/UIStates';
import { UpcomingIjtemaCard } from '../components/UpcomingIjtemaCard';
import { usePageSeo } from '../utils/seo';

export function DistrictsPage() {
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('');

  usePageSeo({
    title: 'District-wise Tablighi Jamaat Ijtema Directory India | Ijtema India',
    description:
      'Find district-level Tablighi Jamaat Ijtema gatherings, bayaan schedules, and venue directions across India.',
    canonicalPath: '/districts',
  });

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
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Districts' }]}
        title="District-wise Ijtema Directory"
        description="Browse districts across India with active or upcoming Ijtema gatherings."
      />

      <section aria-label="Filter districts" className="border-b border-[#E2E8F0] bg-white py-5">
        <div className="mx-auto grid max-w-[1280px] grid-cols-1 gap-3 px-4 sm:grid-cols-2 sm:px-6">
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
              className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAF9] px-3.5 text-sm text-[#111827] focus:border-[#064E3B] focus:bg-white focus:outline-none"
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
              className="min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAF9] px-3 text-sm text-[#111827] focus:border-[#064E3B] focus:bg-white focus:outline-none"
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
      </section>

      <section aria-label="Districts directory" className="bg-[#F8FAF9] py-8 sm:py-10">
        <div className="mx-auto max-w-[1280px] space-y-6 px-4 sm:px-6">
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
      </section>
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

  usePageSeo({
    title: payload?.district
      ? `${payload.district.name} District Tablighi Jamaat Ijtema | Ijtema India`
      : 'District Tablighi Jamaat Ijtema | Ijtema India',
    description: payload?.district
      ? `Find Tablighi Jamaat Ijtema dates, timings, and venue updates in ${payload.district.name}.`
      : 'District-wise Tablighi Jamaat Ijtema listings in India.',
    canonicalPath: `/districts/${slug}`,
  });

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
    <div>
      <PageHeader
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Districts', to: '/districts' },
          ...(stateObj ? [{ label: stateObj.name, to: `/states/${stateObj.slug}` }] : []),
          { label: district.name },
        ]}
        title={`${district.name} District Ijtema`}
        actions={
          stateObj ? (
            <Link
              to={`/states/${stateObj.slug}`}
              className="inline-flex min-h-[44px] items-center rounded-xl border border-[#064E3B]/25 bg-white px-4 text-sm font-semibold text-[#064E3B] hover:border-[#064E3B]"
            >
              All districts in {stateObj.name}
            </Link>
          ) : null
        }
      />

      <section className="bg-[#F8FAF9] py-8 sm:py-10">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
          {events.length === 0 ? (
            <EmptyState
              title={`No Ijtema currently listed in ${district.name}`}
              description="Browse nearby districts or view all India listings."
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
