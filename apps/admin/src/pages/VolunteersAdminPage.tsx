import type { VolunteerApplicationDTO } from '@ijtema/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  HeartHandshake,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ConfirmDialog, TableSkeleton } from '../components/AdminUI';
import { apiRequest } from '../services/adminApi';
import { useAuthStore } from '../stores/useAuthStore';
import { useToastStore } from '../stores/useToastStore';

type StatusTab = 'all' | 'pending' | 'approved' | 'rejected';

export function VolunteersAdminPage() {
  const qc = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);
  const currentUser = useAuthStore((s) => s.user);

  const [tab, setTab] = useState<StatusTab>('all');
  const [approveTarget, setApproveTarget] = useState<VolunteerApplicationDTO | null>(null);
  const [accountPassword, setAccountPassword] = useState('');
  const [approveNotes, setApproveNotes] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<VolunteerApplicationDTO | null>(null);
  const [issuedCredentials, setIssuedCredentials] = useState<{
    name: string;
    email: string;
    roleSlug: string;
    password?: string;
    scope: string;
  } | null>(null);

  const canCreateAccount =
    currentUser?.role.slug === 'super_admin' ||
    Boolean(currentUser?.role.permissions?.includes('users:manage'));

  const query = useQuery({
    queryKey: ['admin-volunteers'],
    queryFn: () => apiRequest<VolunteerApplicationDTO[]>('/admin/volunteers'),
  });

  useEffect(() => {
    if (!approveTarget) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setApproveTarget(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [approveTarget]);

  const updateStatusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'pending' | 'approved' | 'rejected' }) =>
      apiRequest<VolunteerApplicationDTO>(`/admin/volunteers/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: (res) => {
      pushToast({
        title: `Volunteer marked ${res.data.status}`,
        variant: 'success',
      });
      void qc.invalidateQueries({ queryKey: ['admin-volunteers'] });
    },
    onError: (err) =>
      pushToast({
        title: 'Status update failed',
        description: (err as Error).message,
        variant: 'error',
      }),
  });

  const approveAccountMut = useMutation({
    mutationFn: ({
      id,
      password,
      adminNotes,
    }: {
      id: string;
      password: string;
      adminNotes: string;
    }) =>
      apiRequest<{
        application: VolunteerApplicationDTO;
        user: { _id: string; name: string; email: string; roleSlug: string };
        issuedPassword?: string;
      }>(`/admin/volunteers/${id}/approve`, {
        method: 'POST',
        body: JSON.stringify({
          ...(password.trim() ? { password: password.trim() } : {}),
          ...(adminNotes.trim() ? { adminNotes: adminNotes.trim() } : {}),
        }),
      }),
    onSuccess: (res, vars) => {
      const target = approveTarget;
      const scope = target
        ? [target.districtName, target.stateName].filter(Boolean).join(', ')
        : '';
      setIssuedCredentials({
        name: res.data.user.name,
        email: res.data.user.email,
        roleSlug: res.data.user.roleSlug,
        password: res.data.issuedPassword || vars.password.trim() || undefined,
        scope,
      });
      setApproveTarget(null);
      setAccountPassword('');
      setApproveNotes('');
      pushToast({
        title: 'Coordinator account created',
        description: `${res.data.user.email} can now sign in for ${scope}.`,
        variant: 'success',
      });
      void qc.invalidateQueries({ queryKey: ['admin-volunteers'] });
      void qc.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (err) =>
      pushToast({
        title: 'Account creation failed',
        description: (err as Error).message,
        variant: 'error',
      }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => apiRequest(`/admin/volunteers/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setDeleteTarget(null);
      pushToast({ title: 'Volunteer application removed', variant: 'success' });
      void qc.invalidateQueries({ queryKey: ['admin-volunteers'] });
    },
    onError: (err) =>
      pushToast({
        title: 'Delete failed',
        description: (err as Error).message,
        variant: 'error',
      }),
  });

  const allItems = useMemo(() => query.data?.data ?? [], [query.data]);

  const counts = useMemo(
    () => ({
      all: allItems.length,
      pending: allItems.filter((i) => i.status === 'pending').length,
      approved: allItems.filter((i) => i.status === 'approved').length,
      rejected: allItems.filter((i) => i.status === 'rejected').length,
    }),
    [allItems],
  );

  const visibleItems = useMemo(
    () => (tab === 'all' ? allItems : allItems.filter((i) => i.status === tab)),
    [allItems, tab],
  );

  if (query.isLoading) return <TableSkeleton />;

  if (query.isError) {
    return (
      <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-6">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#B91C1C]" aria-hidden="true" />
          <div className="space-y-3">
            <div>
              <h1 className="text-lg font-bold text-[#111827]">Could not load volunteer applications</h1>
              <p className="mt-1 text-sm text-[#475569]">
                {(query.error as Error)?.message || 'Unable to load /admin/volunteers.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void query.refetch()}
              className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#111827]"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-[#111827]">
            <HeartHandshake className="h-6 w-6 text-[#064E3B]" aria-hidden="true" />
            <span>State &amp; District Volunteers</span>
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Unpaid community khidmat volunteers offering to collect and maintain verified State or District Ijtema details.
          </p>
        </div>
      </div>

      {issuedCredentials && (
        <div
          role="status"
          className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-[#047857]/40 bg-[#E8F5EC] p-5"
        >
          <div className="space-y-1.5 text-sm text-[#111827]">
            <p className="flex items-center gap-2 font-bold text-[#064E3B]">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Coordinator Login Created for {issuedCredentials.name}</span>
            </p>
            <p className="text-xs text-[#475569]">
              Scope: {issuedCredentials.scope} ({issuedCredentials.roleSlug.replace('_', ' ')})
            </p>
            <p className="font-mono text-xs">
              Email: <strong>{issuedCredentials.email}</strong>
              {issuedCredentials.password ? (
                <>
                  {' · '}Password: <strong>{issuedCredentials.password}</strong>
                </>
              ) : null}
            </p>
          </div>
          <div className="flex gap-2">
            {issuedCredentials.password && (
              <button
                type="button"
                onClick={() => {
                  const text = `Ijtema India Volunteer Login\nEmail: ${issuedCredentials.email}\nPassword: ${issuedCredentials.password}\nScope: ${issuedCredentials.scope}`;
                  void navigator.clipboard?.writeText(text);
                  pushToast({ title: 'Login details copied to clipboard', variant: 'success' });
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#064E3B] bg-white px-3.5 text-xs font-semibold text-[#064E3B]"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy Credentials</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIssuedCredentials(null)}
              aria-label="Dismiss credentials banner"
              className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E2E8F0] bg-white p-2 text-[#475569]"
            >
              <X className="mx-auto h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Filter Tabs */}
      <div role="tablist" aria-label="Filter volunteer applications" className="flex flex-wrap gap-2">
        {(
          [
            { key: 'all', label: 'All' },
            { key: 'pending', label: 'Pending' },
            { key: 'approved', label: 'Approved' },
            { key: 'rejected', label: 'Rejected' },
          ] as const
        ).map((item) => {
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.key)}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors ${
                active
                  ? 'border-[#064E3B] bg-[#064E3B] text-white'
                  : 'border-[#E2E8F0] bg-white text-[#111827] hover:bg-[#F8FAF9]'
              }`}
            >
              <span>{item.label}</span>
              <span
                className={`rounded-md px-1.5 py-0.5 text-xs font-bold ${
                  active ? 'bg-white/20 text-white' : 'bg-[#F8FAF9] text-[#475569]'
                }`}
              >
                {counts[item.key]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Applications List */}
      {visibleItems.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center">
          <p className="text-base font-bold text-[#111827]">
            No {tab === 'all' ? '' : `${tab} `}volunteer applications yet
          </p>
          <p className="mt-1 text-sm text-[#475569]">
            People who volunteer state-wise or district-wise on /volunteer appear here for review and activation.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleItems.map((vol) => {
            const areaLabel = [vol.districtName, vol.city, vol.stateName]
              .filter(Boolean)
              .join(', ');
            const hasAccount = Boolean(vol.createdUserId);

            return (
              <div
                key={vol._id}
                className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-[#111827]">{vol.name}</h2>
                      <span
                        className={`rounded-md px-2.5 py-0.5 text-xs font-bold capitalize ${
                          vol.status === 'approved'
                            ? 'bg-[#E8F5EC] text-[#064E3B]'
                            : vol.status === 'rejected'
                              ? 'bg-[#FEF2F2] text-[#B91C1C]'
                              : 'bg-[#FFFBEB] text-[#92400E]'
                        }`}
                      >
                        {vol.status}
                      </span>
                      <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAF9] px-2.5 py-0.5 text-xs font-semibold text-[#111827]">
                        {vol.scopeType === 'state' ? 'State-wise Coordinator' : 'District-wise Coordinator'}
                      </span>
                      {hasAccount && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#E8F5EC] px-2.5 py-0.5 text-xs font-semibold text-[#064E3B]">
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          Portal Login Active
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475569]">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#064E3B]">
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                        {areaLabel}
                      </span>
                      <a
                        href={`tel:${vol.phone.replace(/\s+/g, '')}`}
                        className="inline-flex items-center gap-1 hover:text-[#064E3B] hover:underline"
                      >
                        <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                        {vol.phone}
                      </a>
                      <a
                        href={`mailto:${vol.email}`}
                        className="inline-flex items-center gap-1 hover:text-[#064E3B] hover:underline"
                      >
                        <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                        {vol.email}
                      </a>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label htmlFor={`vol-status-${vol._id}`} className="sr-only">
                      Status for {vol.name}
                    </label>
                    <select
                      id={`vol-status-${vol._id}`}
                      value={vol.status}
                      onChange={(e) =>
                        updateStatusMut.mutate({
                          id: vol._id,
                          status: e.target.value as 'pending' | 'approved' | 'rejected',
                        })
                      }
                      className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-xs font-semibold text-[#111827]"
                    >
                      <option value="pending">Pending</option>
                      <option value="approved">Approved</option>
                      <option value="rejected">Rejected</option>
                    </select>

                    {canCreateAccount && !hasAccount && (
                      <button
                        type="button"
                        onClick={() => {
                          setApproveTarget(vol);
                          setAccountPassword('');
                          setApproveNotes(vol.adminNotes || '');
                        }}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#064E3B] px-3.5 text-xs font-semibold text-white hover:bg-[#047857]"
                      >
                        <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Approve &amp; Create Login</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(vol)}
                      aria-label={`Remove ${vol.name}`}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 text-xs font-semibold text-[#B91C1C] hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>

                {vol.experienceNote && (
                  <p className="rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] p-3 text-sm text-[#111827]">
                    {vol.experienceNote}
                  </p>
                )}

                <p className="text-xs text-[#475569]">
                  Voluntary khidmat confirmed (no salary) · Submitted{' '}
                  {new Date(vol.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Approve & Create Scoped Coordinator Account Modal */}
      {approveTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="approve-volunteer-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-6">
            <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
              <div>
                <h2 id="approve-volunteer-title" className="text-lg font-bold text-[#111827]">
                  Approve Volunteer &amp; Create Portal Login
                </h2>
                <p className="mt-1 text-xs text-[#475569]">
                  {approveTarget.name} ({approveTarget.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setApproveTarget(null)}
                aria-label="Close approve volunteer dialog"
                className="min-h-[44px] min-w-[44px] rounded-xl p-2 text-[#475569] hover:bg-[#F8FAF9]"
              >
                <X className="mx-auto h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] p-3 text-xs text-[#111827]">
                <p>
                  <strong>Assigned Role:</strong>{' '}
                  {approveTarget.scopeType === 'district' && approveTarget.district
                    ? 'District Admin (restricted to their district)'
                    : 'State Admin (restricted to their state)'}
                </p>
                <p className="mt-1">
                  <strong>Scope:</strong>{' '}
                  {[approveTarget.districtName, approveTarget.stateName].filter(Boolean).join(', ')}
                </p>
              </div>

              <div>
                <label htmlFor="vol-acc-pass" className="mb-1 block text-xs font-bold uppercase text-[#475569]">
                  Initial Login Password (Optional)
                </label>
                <input
                  id="vol-acc-pass"
                  type="text"
                  value={accountPassword}
                  onChange={(e) => setAccountPassword(e.target.value)}
                  placeholder="Leave blank to auto-generate a secure password"
                  className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
                />
                <p className="mt-1 text-xs text-[#475569]">
                  If entered manually, use at least 8 characters.
                </p>
              </div>

              <div>
                <label htmlFor="vol-acc-notes" className="mb-1 block text-xs font-bold uppercase text-[#475569]">
                  Admin Review Notes (Optional)
                </label>
                <textarea
                  id="vol-acc-notes"
                  rows={2}
                  value={approveNotes}
                  onChange={(e) => setApproveNotes(e.target.value)}
                  placeholder="Verification details or WhatsApp confirmation note..."
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] p-3 text-sm"
                />
              </div>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-2.5 border-t border-[#E2E8F0] pt-4">
              <button
                type="button"
                onClick={() => setApproveTarget(null)}
                className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#475569]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={approveAccountMut.isPending}
                onClick={() =>
                  approveAccountMut.mutate({
                    id: approveTarget._id,
                    password: accountPassword,
                    adminNotes: approveNotes,
                  })
                }
                className="min-h-[44px] rounded-xl bg-[#064E3B] px-5 text-sm font-semibold text-white hover:bg-[#047857] disabled:opacity-60"
              >
                {approveAccountMut.isPending ? 'Creating Login...' : 'Create Scoped Coordinator Account'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        destructive
        title="Remove Volunteer Application"
        description={
          deleteTarget
            ? `Remove volunteer application from ${deleteTarget.name} (${deleteTarget.email})?`
            : ''
        }
        confirmLabel={deleteMut.isPending ? 'Removing...' : 'Remove'}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteMut.mutate(deleteTarget._id);
        }}
      />
    </div>
  );
}
