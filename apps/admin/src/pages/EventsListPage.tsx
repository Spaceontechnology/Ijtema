import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  Copy,
  Edit,
  Eye,
  PlusCircle,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { IjtemaEventDTO } from '@ijtema/shared';
import { apiRequest } from '../services/adminApi';
import { useToastStore } from '../stores/useToastStore';
import { AdminEmptyState, ConfirmDialog, TableSkeleton } from '../components/AdminUI';

export function EventsListPage({
  presetLifecycle,
  presetPublication,
  title = 'All Ijtema Events',
}: {
  presetLifecycle?: string;
  presetPublication?: string;
  title?: string;
}) {
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('q') ?? '');
  const [showTrash, setShowTrash] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);

  const query = useQuery({
    queryKey: ['admin-events', presetLifecycle, presetPublication, showTrash, search],
    queryFn: () => {
      const qs = new URLSearchParams();
      if (presetLifecycle) qs.set('lifecycle', presetLifecycle);
      if (presetPublication) qs.set('publicationStatus', presetPublication);
      if (showTrash) qs.set('includeDeleted', 'true');
      if (search.trim()) qs.set('q', search.trim());
      return apiRequest<IjtemaEventDTO[]>(`/admin/events?${qs.toString()}`);
    },
  });

  const actionMutation = useMutation({
    mutationFn: ({ id, action, method = 'POST' }: { id: string; action: string; method?: string }) =>
      apiRequest(`/admin/events/${id}${action}`, { method }),
    onSuccess: (_data, vars) => {
      pushToast({
        title: `Action completed (${vars.action.replace('/', '') || 'deleted'})`,
        variant: 'success',
      });
      void queryClient.invalidateQueries({ queryKey: ['admin-events'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
    onError: (err) => {
      pushToast({ title: 'Action failed', description: (err as Error).message, variant: 'error' });
    },
  });

  const events = query.data?.data ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#111827]">{title}</h1>
          <p className="text-sm text-[#475569]">
            Manage listings, publication status, and automatic IST schedules.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowTrash((p) => !p)}
            className={`min-h-[44px] rounded-xl border px-4 text-sm font-semibold ${
              showTrash
                ? 'border-[#064E3B] bg-[#E8F5EC] text-[#064E3B]'
                : 'border-[#E2E8F0] bg-white text-[#475569]'
            }`}
          >
            {showTrash ? 'Viewing Deleted Trash' : 'View Deleted Trash'}
          </button>
          <Link
            to="/events/new"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#064E3B] px-4 text-sm font-semibold text-white hover:bg-[#047857]"
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            <span>Add Ijtema</span>
          </Link>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
        <label htmlFor="events-admin-search" className="sr-only">
          Search events
        </label>
        <input
          id="events-admin-search"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by title, venue, or organizer..."
          className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3.5 text-sm"
        />
      </div>

      {query.isLoading && <TableSkeleton />}

      {!query.isLoading && events.length === 0 && (
        <AdminEmptyState
          title="No Ijtema listings in this view"
          description="Create a new Ijtema event or switch filters."
          action={
            <Link
              to="/events/new"
              className="inline-flex min-h-[44px] items-center rounded-xl bg-[#064E3B] px-4 text-sm font-semibold text-white"
            >
              Create Ijtema
            </Link>
          }
        />
      )}

      {events.length > 0 && (
        <>
          {/* Mobile & Small Tablet Cards */}
          <div className="space-y-3 md:hidden">
            {events.map((ev) => {
              const stName = typeof ev.state === 'object' ? ev.state.name : '';
              const dtName = typeof ev.district === 'object' ? ev.district.name : '';
              return (
                <div
                  key={ev._id}
                  className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-[#111827]">{ev.title}</p>
                      <p className="text-xs text-[#475569]">
                        {dtName}, {stName}
                      </p>
                    </div>
                    <span className="rounded-lg bg-[#E8F5EC] px-2.5 py-1 text-xs font-semibold capitalize text-[#064E3B]">
                      {ev.computedStatus.lifecycleStatus.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-[#475569]">
                    {ev.computedStatus.istDateRangeLabel} · {ev.publicationStatus.replace('_', ' ')}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {!showTrash ? (
                      <>
                        <Link
                          to={`/events/${ev._id}/edit`}
                          className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-xl border border-[#E2E8F0] px-3 text-xs font-semibold text-[#111827]"
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() =>
                            actionMutation.mutate({
                              id: ev._id,
                              action:
                                ev.publicationStatus === 'published'
                                  ? '/unpublish'
                                  : '/publish',
                            })
                          }
                          className="min-h-[40px] flex-1 rounded-xl bg-[#064E3B] px-3 text-xs font-semibold text-white"
                        >
                          {ev.publicationStatus === 'published' ? 'Unpublish' : 'Publish'}
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${ev.title}`}
                          onClick={() => setConfirmDeleteId(ev._id)}
                          className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-red-200 text-[#DC2626]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          actionMutation.mutate({ id: ev._id, action: '/restore' })
                        }
                        className="inline-flex min-h-[40px] w-full items-center justify-center gap-1 rounded-xl bg-[#064E3B] px-3 text-xs font-semibold text-white"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Restore</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop & Tablet Data Table */}
          <div className="hidden overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white md:block">
          <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
            <thead className="bg-[#F8FAF9] text-xs font-bold uppercase text-[#475569]">
              <tr>
                <th className="px-4 py-3">Event & Location</th>
                <th className="px-4 py-3">IST Dates</th>
                <th className="px-4 py-3">Lifecycle</th>
                <th className="px-4 py-3">Publication</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {events.map((ev) => {
                const stName = typeof ev.state === 'object' ? ev.state.name : '';
                const dtName = typeof ev.district === 'object' ? ev.district.name : '';
                return (
                  <tr key={ev._id} className="hover:bg-[#F8FAF9]/60">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#111827]">{ev.title}</p>
                      <p className="text-xs text-[#475569]">
                        {dtName}, {stName}
                        {ev.isSampleData ? ' · Sample Data' : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#111827]">
                      <p className="font-semibold">{ev.computedStatus.istDateRangeLabel}</p>
                      <p className="text-[#475569]">
                        {ev.computedStatus.totalDays} days · {ev.computedStatus.countdownLabel}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-block rounded-lg bg-[#E8F5EC] px-2.5 py-1 text-xs font-semibold capitalize text-[#064E3B]">
                        {ev.computedStatus.lifecycleStatus.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-block rounded-lg border border-[#E2E8F0] bg-[#F8FAF9] px-2.5 py-1 text-xs font-semibold capitalize text-[#475569]">
                        {ev.publicationStatus.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {!showTrash ? (
                          <>
                            <Link
                              to={`/events/${ev._id}/edit`}
                              title="Edit"
                              aria-label={`Edit ${ev.title}`}
                              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[#E2E8F0] text-[#111827] hover:border-[#064E3B]"
                            >
                              <Edit className="h-4 w-4" aria-hidden="true" />
                            </Link>
                            {ev.publicationStatus === 'published' ? (
                              <button
                                type="button"
                                onClick={() =>
                                  actionMutation.mutate({ id: ev._id, action: '/unpublish' })
                                }
                                className="min-h-[36px] rounded-lg border border-[#E2E8F0] px-2.5 text-xs font-semibold text-[#475569] hover:border-[#064E3B]"
                              >
                                Unpublish
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  actionMutation.mutate({ id: ev._id, action: '/publish' })
                                }
                                className="min-h-[36px] rounded-lg bg-[#064E3B] px-2.5 text-xs font-semibold text-white hover:bg-[#047857]"
                              >
                                Publish
                              </button>
                            )}
                            <button
                              type="button"
                              title="Duplicate"
                              aria-label={`Duplicate ${ev.title}`}
                              onClick={() =>
                                actionMutation.mutate({ id: ev._id, action: '/duplicate' })
                              }
                              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[#E2E8F0] text-[#475569]"
                            >
                              <Copy className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              title="Archive"
                              aria-label={`Archive ${ev.title}`}
                              onClick={() =>
                                actionMutation.mutate({ id: ev._id, action: '/archive' })
                              }
                              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[#E2E8F0] text-[#475569]"
                            >
                              <Archive className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <a
                              href={`http://localhost:5173/events/${ev.slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="View on public site"
                              aria-label={`Preview ${ev.title}`}
                              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[#E2E8F0] text-[#064E3B]"
                            >
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            </a>
                            <button
                              type="button"
                              title="Delete"
                              aria-label={`Delete ${ev.title}`}
                              onClick={() => setConfirmDeleteId(ev._id)}
                              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-red-200 text-[#DC2626] hover:bg-red-50"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              actionMutation.mutate({ id: ev._id, action: '/restore' })
                            }
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#064E3B] px-3 text-xs font-semibold text-white"
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Restore</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(confirmDeleteId)}
        title="Move event to trash?"
        description="This event will be hidden from the public portal and can be restored anytime from Deleted Trash."
        confirmLabel="Move to Trash"
        destructive
        onCancel={() => setConfirmDeleteId(null)}
        onConfirm={() => {
          if (confirmDeleteId) {
            actionMutation.mutate({ id: confirmDeleteId, action: '', method: 'DELETE' });
          }
          setConfirmDeleteId(null);
        }}
      />
    </div>
  );
}
