import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ANNOUNCEMENT_TYPES } from '@ijtema/shared';
import { publicApi } from '../services/api';
import { AnnouncementBanner } from '../components/AnnouncementBanner';
import { PageHeader } from '../components/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '../components/UIStates';
import { usePageSeo } from '../utils/seo';

export function AnnouncementsPage() {
  const [typeFilter, setTypeFilter] = useState('');

  usePageSeo({
    title: 'Tablighi Jamaat Ijtema Announcements & Venue Notices | Ijtema India',
    description:
      'Official Tablighi Jamaat Ijtema announcements, venue shifts, dua timing changes, mashwara alerts, and shuttle updates.',
    canonicalPath: '/announcements',
  });

  const query = useQuery({
    queryKey: ['public-announcements', typeFilter],
    queryFn: () => publicApi.getAnnouncements(typeFilter ? { type: typeFilter } : undefined),
  });

  const items = query.data?.data ?? [];

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Announcements' }]}
        title="Important Announcements"
        description="Published notices regarding venue changes, timings, transportation, and schedule updates."
      />

      <section aria-label="Filter announcement category" className="border-b border-[#E2E8F0] bg-white py-4 sm:py-5">
        <div className="mx-auto flex max-w-[1280px] flex-wrap gap-2 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setTypeFilter('')}
            className={`min-h-[44px] rounded-xl border px-4 text-xs font-semibold sm:text-sm ${
              typeFilter === ''
                ? 'border-[#064E3B] bg-[#064E3B] text-white'
                : 'border-[#CBD5E1] bg-[#F8FAF9] text-[#334155] hover:border-[#064E3B] hover:bg-white'
            }`}
          >
            All Notices
          </button>
          {ANNOUNCEMENT_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`min-h-[44px] rounded-xl border px-4 text-xs font-semibold capitalize sm:text-sm ${
                typeFilter === t
                  ? 'border-[#064E3B] bg-[#064E3B] text-white'
                  : 'border-[#CBD5E1] bg-[#F8FAF9] text-[#334155] hover:border-[#064E3B] hover:bg-white'
              }`}
            >
              {t.replace('_', ' ')}
            </button>
          ))}
        </div>
      </section>

      <section aria-label="Announcements list" className="bg-[#F8FAF9] py-8 sm:py-10">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
          {query.isLoading && <LoadingState />}
          {query.isError && <ErrorState onRetry={() => void query.refetch()} />}
          {!query.isLoading && !query.isError && items.length === 0 && (
            <EmptyState
              title="No active announcements"
              description="There are no published announcements matching this category."
            />
          )}
          {items.length > 0 && <AnnouncementBanner announcements={items} />}
        </div>
      </section>
    </div>
  );
}
