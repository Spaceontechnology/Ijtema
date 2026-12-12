import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, CheckCircle2, Eye, Monitor, PlusCircle, Smartphone, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ActiveAdminSummaryDTO, IjtemaEventDTO, VisitorStatsDTO } from '@ijtema/shared';
import { apiRequest } from '../services/adminApi';
import { useToastStore } from '../stores/useToastStore';
import { TableSkeleton } from '../components/AdminUI';

interface DashboardPayload {
  counts: {
    totalEvents: number;
    upcomingEvents: number;
    ongoingEvents: number;
    completedEvents: number;
    postponedOrCancelled: number;
    pendingApprovals: number;
    drafts: number;
    activeStates: number;
    activeDistricts: number;
    unreadNotifications: number;
  };
  visitorStats?: VisitorStatsDTO;
  activeAdminsNow?: ActiveAdminSummaryDTO[];
  pendingApprovalList: IjtemaEventDTO[];
  recentAnnouncements: Array<{
    _id: string;
    title: string;
    type: string;
    isPublished: boolean;
    createdAt: string;
  }>;
  recentActivity: Array<{
    _id: string;
    actorName: string;
    action: string;
    summary: string;
    createdAt: string;
  }>;
}

export function DashboardPage() {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);

  const query = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: () => apiRequest<DashboardPayload>('/admin/dashboard'),
    refetchInterval: 10_000,
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/admin/events/${id}/approve`, { method: 'POST' }),
    onSuccess: () => {
      pushToast({ title: 'Event approved and published', variant: 'success' });
      void queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
    onError: (err) => {
      pushToast({ title: 'Approval failed', description: (err as Error).message, variant: 'error' });
    },
  });

  if (query.isLoading) return <TableSkeleton rows={6} />;

  const data = query.data?.data;
  if (!data) {
    return (
      <div className="rounded-2xl border border-red-200 bg-white p-6 text-sm text-[#DC2626]">
        Unable to load dashboard summary.
      </div>
    );
  }

  const { counts, visitorStats, activeAdminsNow = [], pendingApprovalList, recentAnnouncements, recentActivity } = data;

  const summaryItems = [
    { label: 'Total Ijtema', value: counts.totalEvents, to: '/events' },
    { label: 'Ongoing Live', value: counts.ongoingEvents, to: '/events/ongoing' },
    { label: 'Upcoming', value: counts.upcomingEvents, to: '/events/upcoming' },
    { label: 'Completed', value: counts.completedEvents, to: '/events/completed' },
    { label: 'Pending Approvals', value: counts.pendingApprovals, to: '/events/pending' },
    { label: 'Postponed / Cancelled', value: counts.postponedOrCancelled, to: '/events' },
    { label: 'Active States & UTs', value: counts.activeStates, to: '/states' },
    { label: 'Active Districts', value: counts.activeDistricts, to: '/districts' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827]">Operations Overview</h1>
          <p className="text-sm text-[#475569]">
            Live status counts calculated in Asia/Kolkata (IST).
          </p>
        </div>
        <Link
          to="/events/new"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#064E3B] px-4 text-sm font-semibold text-white hover:bg-[#047857]"
        >
          <PlusCircle className="h-4 w-4" aria-hidden="true" />
          <span>Add New Ijtema</span>
        </Link>
      </div>

      {/* Real DB Metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {summaryItems.map((item) => (
          <Link
            key={item.label}
            to={item.to}
            className="rounded-2xl border border-[#E2E8F0] bg-white p-4 transition-colors hover:border-[#064E3B]"
          >
            <p className="text-xs font-semibold text-[#475569]">{item.label}</p>
            <p className="mt-1.5 text-2xl font-bold text-[#064E3B]">{item.value}</p>
          </Link>
        ))}
      </div>

      {/* Live Visitor Traffic & Current Active Users */}
      {visitorStats && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-[#047857]/30 bg-[#E8F5EC]/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#064E3B]">Active Visitors Now</p>
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-[#064E3B]">
                  <span className="h-2 w-2 rounded-full bg-[#047857]" aria-hidden="true" />
                  Live
                </span>
              </div>
              <p className="mt-1.5 text-2xl font-bold text-[#064E3B]">{visitorStats.activeVisitorsNow}</p>
              <p className="mt-0.5 text-[11px] text-[#475569]">On website in last 5 min</p>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#475569]">Today&apos;s Visitors</p>
                <Users className="h-4 w-4 text-[#064E3B]" aria-hidden="true" />
              </div>
              <p className="mt-1.5 text-2xl font-bold text-[#111827]">{visitorStats.todayUniqueVisitors}</p>
              <p className="mt-0.5 text-[11px] text-[#475569]">Unique daily browsers (IST)</p>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#475569]">Today&apos;s Page Views</p>
                <Eye className="h-4 w-4 text-[#064E3B]" aria-hidden="true" />
              </div>
              <p className="mt-1.5 text-2xl font-bold text-[#111827]">{visitorStats.todayPageViews}</p>
              <p className="mt-0.5 text-[11px] text-[#475569]">
                Total recorded: {visitorStats.totalPageViews}
              </p>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#475569]">Active Admins Now</p>
                <Activity className="h-4 w-4 text-[#064E3B]" aria-hidden="true" />
              </div>
              <p className="mt-1.5 text-2xl font-bold text-[#064E3B]">{activeAdminsNow.length}</p>
              <p className="mt-0.5 text-[11px] text-[#475569]">Signed in within last 5 min</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                <h2 className="text-base font-bold text-[#111827]">Current Active Users (Admins)</h2>
                <Link to="/users" className="text-xs font-semibold text-[#064E3B] hover:underline">
                  Manage users
                </Link>
              </div>
              {activeAdminsNow.length === 0 ? (
                <p className="py-6 text-sm text-[#475569]">
                  No admin accounts active in the last 5 minutes.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-[#E2E8F0]">
                  {activeAdminsNow.map((adm) => (
                    <li key={adm._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                      <div>
                        <p className="font-semibold text-[#111827]">{adm.name}</p>
                        <p className="text-xs text-[#475569]">
                          {adm.email} · {adm.roleName}
                        </p>
                      </div>
                      <div className="text-right text-xs">
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#E8F5EC] px-2 py-0.5 font-semibold text-[#064E3B]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#047857]" aria-hidden="true" />
                          Online ({adm.activeSessions} session{adm.activeSessions === 1 ? '' : 's'})
                        </span>
                        <p className="mt-0.5 text-[11px] text-[#475569]">
                          {new Date(adm.lastActiveAt).toLocaleTimeString('en-IN', {
                            timeZone: 'Asia/Kolkata',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                          IST
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
                <h2 className="text-base font-bold text-[#111827]">Today&apos;s Visitor Breakdown</h2>
                <div className="flex items-center gap-3 text-xs font-semibold text-[#475569]">
                  <span className="inline-flex items-center gap-1">
                    <Smartphone className="h-3.5 w-3.5 text-[#064E3B]" aria-hidden="true" />
                    Mobile {visitorStats.deviceBreakdown.mobile}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Monitor className="h-3.5 w-3.5 text-[#064E3B]" aria-hidden="true" />
                    Desktop {visitorStats.deviceBreakdown.desktop}
                  </span>
                </div>
              </div>

              <div className="mt-3 space-y-3">
                <div>
                  <p className="mb-1.5 text-xs font-bold uppercase text-[#475569]">Top Visited Pages Today</p>
                  {visitorStats.topPages.length === 0 ? (
                    <p className="text-sm text-[#475569]">No page views recorded yet today.</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {visitorStats.topPages.map((pg) => (
                        <li
                          key={pg.path}
                          className="flex items-center justify-between rounded-lg bg-[#F8FAF9] px-3 py-1.5 text-xs"
                        >
                          <span className="truncate font-mono text-[#111827]">{pg.path}</span>
                          <span className="ml-3 shrink-0 font-bold text-[#064E3B]">
                            {pg.views} view{pg.views === 1 ? '' : 's'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <p className="mb-1.5 text-xs font-bold uppercase text-[#475569]">Last 7 Days (IST)</p>
                  <div className="grid grid-cols-7 gap-1.5 text-center">
                    {visitorStats.dailyTrend.map((d) => (
                      <div key={d.date} className="rounded-lg border border-[#E2E8F0] bg-[#F8FAF9] p-1.5">
                        <p className="text-[10px] font-semibold text-[#475569]">{d.date.slice(5)}</p>
                        <p className="mt-0.5 text-xs font-bold text-[#064E3B]">{d.uniqueVisitors}</p>
                        <p className="text-[10px] text-[#475569]">{d.pageViews} pv</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-1.5 text-xs font-bold uppercase text-[#475569]">
                    Live Visitor Heartbeats (Last 5 min)
                  </p>
                  {(visitorStats.activeVisitorsList ?? []).length === 0 ? (
                    <p className="text-xs text-[#475569]">
                      No anonymous visitors active on the public portal in the last 5 minutes.
                    </p>
                  ) : (
                    <ul className="space-y-1.5">
                      {(visitorStats.activeVisitorsList ?? []).map((v) => (
                        <li
                          key={`${v.visitorTag}-${v.lastSeenAt}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAF9] px-3 py-1.5 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span className="h-2 w-2 rounded-full bg-[#047857]" aria-hidden="true" />
                            <span className="font-semibold text-[#111827]">{v.visitorTag}</span>
                            <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-[#064E3B]">
                              {v.lastPath}
                            </span>
                          </div>
                          <span className="text-[11px] text-[#475569]">
                            {v.deviceType} · {v.pageViews} pv ·{' '}
                            {new Date(v.lastSeenAt).toLocaleTimeString('en-IN', {
                              timeZone: 'Asia/Kolkata',
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                            })}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </section>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Pending Approvals Queue */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <h2 className="text-base font-bold text-[#111827]">Pending Approvals</h2>
            <Link to="/events/pending" className="text-xs font-semibold text-[#064E3B] hover:underline">
              View queue
            </Link>
          </div>
          {pendingApprovalList.length === 0 ? (
            <p className="py-6 text-sm text-[#475569]">
              No submissions are waiting for moderator approval.
            </p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {pendingApprovalList.map((ev) => (
                <li
                  key={ev._id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] p-3"
                >
                  <div>
                    <Link
                      to={`/events/${ev._id}/edit`}
                      className="text-sm font-semibold text-[#111827] hover:underline"
                    >
                      {ev.title}
                    </Link>
                    <p className="text-xs text-[#475569]">
                      {typeof ev.state === 'object' ? ev.state.name : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => approveMutation.mutate(ev._id)}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-[#064E3B] px-3 text-xs font-semibold text-white hover:bg-[#047857]"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Approve & Publish</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent Announcements */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <h2 className="text-base font-bold text-[#111827]">Recent Announcements</h2>
            <Link to="/announcements" className="text-xs font-semibold text-[#064E3B] hover:underline">
              Manage
            </Link>
          </div>
          {recentAnnouncements.length === 0 ? (
            <p className="py-6 text-sm text-[#475569]">No announcements posted yet.</p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {recentAnnouncements.map((a) => (
                <li key={a._id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase text-[#064E3B]">
                      {a.type.replace('_', ' ')}
                    </span>
                    <span className="text-xs text-[#475569]">
                      {a.isPublished ? 'Published' : 'Draft'}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-[#111827]">{a.title}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Recent Admin Activity */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
          <h2 className="text-base font-bold text-[#111827]">Recent Admin Activity</h2>
          <Link to="/activity-logs" className="text-xs font-semibold text-[#064E3B] hover:underline">
            Full audit log
          </Link>
        </div>
        {recentActivity.length === 0 ? (
          <p className="py-6 text-sm text-[#475569]">No activity recorded yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-[#E2E8F0]">
            {recentActivity.map((log) => (
              <li key={log._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span>
                  <strong className="text-[#111827]">{log.actorName}</strong>{' '}
                  <span className="text-[#475569]">{log.summary}</span>
                </span>
                <span className="text-xs text-[#64748B]">
                  {new Date(log.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
