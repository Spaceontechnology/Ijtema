import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { ANNOUNCEMENT_TYPES } from '@ijtema/shared';
import { publicApi } from '../services/api';
import { AnnouncementBanner } from '../components/AnnouncementBanner';
import { EmptyState, ErrorState, LoadingState } from '../components/UIStates';

export function AnnouncementsPage() {
  const [typeFilter, setTypeFilter] = useState('');

  useEffect(() => {
    document.title = 'Announcements | Ijtema India';
  }, []);

  const query = useQuery({
    queryKey: ['public-announcements', typeFilter],
    queryFn: () => publicApi.getAnnouncements(typeFilter ? { type: typeFilter } : undefined),
  });

  const items = query.data?.data ?? [];

  return (
    <div className="mx-auto max-w-[1280px] space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <div>
        <h1 className="text-2xl font-bold text-[#111827] sm:text-3xl">
          Important Announcements
        </h1>
        <p className="mt-1 text-sm text-[#475569]">
          Published notices regarding venue changes, timings, transportation, and schedule updates.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTypeFilter('')}
          className={`min-h-[44px] rounded-xl border px-4 text-xs font-semibold ${
            typeFilter === ''
              ? 'border-[#064E3B] bg-[#064E3B] text-white'
              : 'border-[#E2E8F0] bg-white text-[#475569]'
          }`}
        >
          All Notices
        </button>
        {ANNOUNCEMENT_TYPES.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTypeFilter(t)}
            className={`min-h-[44px] rounded-xl border px-4 text-xs font-semibold capitalize ${
              typeFilter === t
                ? 'border-[#064E3B] bg-[#064E3B] text-white'
                : 'border-[#E2E8F0] bg-white text-[#475569]'
            }`}
          >
            {t.replace('_', ' ')}
          </button>
        ))}
      </div>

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
  );
}
