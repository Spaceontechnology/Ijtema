import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import type { IjtemaEventDTO } from '@ijtema/shared';
import { apiRequest } from '../services/adminApi';
import { TableSkeleton } from '../components/AdminUI';

export function ProgrammeManagerPage() {
  const query = useQuery({
    queryKey: ['admin-events-programmes'],
    queryFn: () => apiRequest<IjtemaEventDTO[]>('/admin/events?limit=50'),
  });

  if (query.isLoading) return <TableSkeleton />;

  const events = query.data?.data ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#111827]">Programme Management</h1>
        <p className="text-sm text-[#475569]">
          Select an event to configure day-wise schedules, Bayan, Namaz, Taleem, and Final Dua timings in IST.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {events.map((ev) => (
          <div
            key={ev._id}
            className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5"
          >
            <div>
              <h2 className="text-base font-bold text-[#111827]">{ev.title}</h2>
              <p className="mt-1 text-xs text-[#475569]">
                {ev.computedStatus.istDateRangeLabel} · {ev.schedules.length} sessions configured
              </p>
            </div>
            <div className="mt-4">
              <Link
                to={`/events/${ev._id}/edit`}
                className="inline-flex min-h-[40px] items-center rounded-xl bg-[#064E3B] px-4 text-xs font-semibold text-white"
              >
                Edit Programme & Schedule
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
