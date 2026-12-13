import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban, CheckCircle2, Mail, Send, ShieldCheck, ShieldOff, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  PERMISSIONS,
  ROLE_SLUGS,
  type AdminSettingsDTO,
  type DistrictDTO,
  type PermissionCode,
  type RoleSlug,
  type StateDTO,
  type UserSummaryDTO,
} from '@ijtema/shared';
import { apiRequest } from '../services/adminApi';
import { useAuthStore } from '../stores/useAuthStore';
import { useToastStore } from '../stores/useToastStore';
import { ConfirmDialog, TableSkeleton } from '../components/AdminUI';
import { NavigationMenuManager } from '../components/NavigationMenuManager';

export function EnquiriesAdminPage() {
  const qc = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);

  const query = useQuery({
    queryKey: ['admin-enquiries'],
    queryFn: () =>
      apiRequest<
        Array<{
          _id: string;
          name: string;
          email: string;
          phone?: string;
          subject: string;
          message: string;
          status: 'new' | 'in_review' | 'resolved';
          createdAt: string;
        }>
      >('/admin/enquiries'),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiRequest(`/admin/enquiries/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      pushToast({ title: 'Enquiry status updated', variant: 'success' });
      void qc.invalidateQueries({ queryKey: ['admin-enquiries'] });
    },
  });

  if (query.isLoading) return <TableSkeleton />;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Contact Enquiries</h1>
      <div className="space-y-3">
        {(query.data?.data ?? []).map((enq) => (
          <div key={enq._id} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold text-[#111827]">{enq.subject}</p>
              <select
                value={enq.status}
                onChange={(e) => updateMut.mutate({ id: enq._id, status: e.target.value })}
                className="min-h-[38px] rounded-lg border border-[#E2E8F0] bg-[#F8FAF9] px-2.5 text-xs font-semibold"
              >
                <option value="new">New</option>
                <option value="in_review">In Review</option>
                <option value="resolved">Resolved</option>
              </select>
            </div>
            <p className="text-xs text-[#475569]">
              From: {enq.name} ({enq.email}) {enq.phone ? `· ${enq.phone}` : ''}
            </p>
            <p className="text-sm text-[#111827]">{enq.message}</p>
          </div>
        ))}
        {(query.data?.data ?? []).length === 0 && (
          <p className="rounded-2xl border border-[#E2E8F0] bg-white p-6 text-sm text-[#475569]">
            No contact enquiries received yet.
          </p>
        )}
      </div>
    </div>
  );
}

export function UsersAdminPage() {
  const qc = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);
  const currentUser = useAuthStore((s) => s.user);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [roleSlug, setRoleSlug] = useState<RoleSlug>('state_admin');
  const [assignedState, setAssignedState] = useState('');
  const [assignedDistrict, setAssignedDistrict] = useState('');

  const [editingUser, setEditingUser] = useState<UserSummaryDTO | null>(null);
  const [editRoleSlug, setEditRoleSlug] = useState<RoleSlug>('state_admin');
  const [editIsActive, setEditIsActive] = useState(true);
  const [editRevoked, setEditRevoked] = useState<PermissionCode[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<UserSummaryDTO | null>(null);

  const usersQuery = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => apiRequest<UserSummaryDTO[]>('/admin/users'),
  });
  const rolesQuery = useQuery({
    queryKey: ['admin-roles'],
    queryFn: () =>
      apiRequest<{
        roles: Array<{
          _id: string;
          name: string;
          slug: RoleSlug;
          permissionCodes: PermissionCode[];
        }>;
      }>('/admin/roles'),
  });
  const statesQuery = useQuery({
    queryKey: ['admin-states'],
    queryFn: () => apiRequest<StateDTO[]>('/admin/states'),
  });
  const distQuery = useQuery({
    queryKey: ['admin-districts'],
    queryFn: () => apiRequest<DistrictDTO[]>('/admin/districts'),
  });

  useEffect(() => {
    if (!editingUser) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditingUser(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editingUser]);

  const createMut = useMutation({
    mutationFn: () =>
      apiRequest('/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          name,
          email,
          password,
          roleSlug,
          assignedStates: assignedState ? [assignedState] : [],
          assignedDistricts: assignedDistrict ? [assignedDistrict] : [],
        }),
      }),
    onSuccess: () => {
      setName('');
      setEmail('');
      setPassword('');
      pushToast({ title: 'User created', variant: 'success' });
      void qc.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (err) => pushToast({ title: 'Error', description: (err as Error).message, variant: 'error' }),
  });

  const updateAccessMut = useMutation({
    mutationFn: ({
      id,
      nextRoleSlug,
      isActive,
      revokedPermissions,
    }: {
      id: string;
      nextRoleSlug: RoleSlug;
      isActive: boolean;
      revokedPermissions: PermissionCode[];
    }) =>
      apiRequest(`/admin/users/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          roleSlug: nextRoleSlug,
          isActive,
          revokedPermissions: nextRoleSlug === 'super_admin' ? [] : revokedPermissions,
        }),
      }),
    onSuccess: () => {
      setEditingUser(null);
      pushToast({ title: 'User permissions updated', variant: 'success' });
      void qc.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (err) => pushToast({ title: 'Update failed', description: (err as Error).message, variant: 'error' }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/admin/users/${id}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      setDeleteTarget(null);
      pushToast({ title: 'Admin user removed', variant: 'success' });
      void qc.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (err) => {
      setDeleteTarget(null);
      pushToast({ title: 'Remove failed', description: (err as Error).message, variant: 'error' });
    },
  });

  const revokeSessionsMut = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/admin/users/${id}/revoke-sessions`, {
        method: 'POST',
      }),
    onSuccess: () => {
      pushToast({ title: 'All active sessions signed out', variant: 'success' });
      void qc.invalidateQueries({ queryKey: ['admin-users'] });
      void qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
    onError: (err) => {
      pushToast({ title: 'Session revoke failed', description: (err as Error).message, variant: 'error' });
    },
  });

  const rolesList = rolesQuery.data?.data?.roles ?? [];
  const rolePermissionsFor = (slug: RoleSlug, fallback?: string[]): PermissionCode[] => {
    const matched = rolesList.find((r) => r.slug === slug);
    if (matched) return matched.permissionCodes;
    if (fallback?.length) return fallback as PermissionCode[];
    return slug === 'super_admin' ? [...PERMISSIONS] : [];
  };

  const openAccessEditor = (u: UserSummaryDTO) => {
    setEditingUser(u);
    setEditRoleSlug(u.role.slug);
    setEditIsActive(u.isActive);
    setEditRevoked((u.revokedPermissions ?? []) as PermissionCode[]);
  };

  if (usersQuery.isLoading) return <TableSkeleton />;

  const editingRolePerms = rolePermissionsFor(
    editRoleSlug,
    editingUser?.role.slug === editRoleSlug ? editingUser.role.permissionCodes : undefined,
  );
  const editingIsSelf = Boolean(editingUser && currentUser && editingUser._id === currentUser._id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#111827]">Users &amp; Access Permissions</h1>
        <p className="mt-1 text-sm text-[#475569]">
          Create admin accounts, remove individual permissions per user, or remove users permanently.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          createMut.mutate();
        }}
        className="grid grid-cols-1 gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:grid-cols-3"
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Full Name"
          required
          className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
        />
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="email@example.com"
          required
          className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password (min 8 chars)"
          required
          className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
        />
        <select
          value={roleSlug}
          onChange={(e) => setRoleSlug(e.target.value as RoleSlug)}
          className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm capitalize"
        >
          {ROLE_SLUGS.map((r) => (
            <option key={r} value={r}>
              {r.replace('_', ' ')}
            </option>
          ))}
        </select>
        <select
          value={assignedState}
          onChange={(e) => setAssignedState(e.target.value)}
          className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
        >
          <option value="">Assigned State (optional)</option>
          {(statesQuery.data?.data ?? []).map((s) => (
            <option key={s._id} value={s._id}>
              {s.name}
            </option>
          ))}
        </select>
        <select
          value={assignedDistrict}
          onChange={(e) => setAssignedDistrict(e.target.value)}
          className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
        >
          <option value="">Assigned District (optional)</option>
          {(distQuery.data?.data ?? []).map((d) => (
            <option key={d._id} value={d._id}>
              {d.name}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={createMut.isPending}
          className="min-h-[44px] rounded-xl bg-[#064E3B] px-5 text-sm font-semibold text-white hover:bg-[#047857] disabled:opacity-60 sm:w-fit"
        >
          {createMut.isPending ? 'Creating...' : 'Create Admin User'}
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
        <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
          <thead className="bg-[#F8FAF9] text-xs font-bold uppercase text-[#475569]">
            <tr>
              <th className="px-4 py-3">Name &amp; Email</th>
              <th className="px-4 py-3">Role &amp; Status</th>
              <th className="px-4 py-3">Scope</th>
              <th className="px-4 py-3">Permissions</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {(usersQuery.data?.data ?? []).map((u) => {
              const isSelf = currentUser?._id === u._id;
              const revokedCount = u.role.slug === 'super_admin' ? 0 : (u.revokedPermissions?.length ?? 0);
              const basePermsCount = rolePermissionsFor(u.role.slug, u.role.permissionCodes).length;

              return (
                <tr key={u._id}>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-[#111827]">{u.name}</p>
                      {isSelf && (
                        <span className="rounded-md bg-[#E8F5EC] px-2 py-0.5 text-xs font-semibold text-[#064E3B]">
                          You
                        </span>
                      )}
                      {u.lastActiveAt && Date.now() - new Date(u.lastActiveAt).getTime() < 5 * 60 * 1000 && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#E8F5EC] px-2 py-0.5 text-xs font-semibold text-[#064E3B]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#047857]" aria-hidden="true" />
                          Online
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#475569]">{u.email}</p>
                    <p className="mt-0.5 text-[11px] text-[#475569]">
                      {u.activeSessionCount ?? 0} active session{(u.activeSessionCount ?? 0) === 1 ? '' : 's'}
                      {u.lastActiveAt
                        ? ` · Seen ${new Date(u.lastActiveAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}`
                        : ''}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#064E3B]">{u.role.name}</p>
                    <div className="mt-1">
                      {u.isActive ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#E8F5EC] px-2 py-0.5 text-xs font-semibold text-[#064E3B]">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#FEF2F2] px-2 py-0.5 text-xs font-semibold text-[#B91C1C]">
                          <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                          Disabled
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#475569]">
                    {u.assignedStates?.map((s) => s.name).join(', ') ||
                      u.assignedDistricts?.map((d) => d.name).join(', ') ||
                      'Global'}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {revokedCount > 0 ? (
                      <span className="inline-flex items-center gap-1.5 rounded-md bg-[#FEF2F2] px-2.5 py-1 font-semibold text-[#B91C1C]">
                        <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
                        {revokedCount} removed ({Math.max(0, basePermsCount - revokedCount)} active)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-md bg-[#F8FAF9] px-2.5 py-1 font-semibold text-[#475569]">
                        <ShieldCheck className="h-3.5 w-3.5 text-[#064E3B]" aria-hidden="true" />
                        Full role ({basePermsCount})
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => openAccessEditor(u)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#111827] hover:bg-[#F8FAF9]"
                      >
                        <ShieldOff className="h-3.5 w-3.5 text-[#064E3B]" aria-hidden="true" />
                        <span>Permissions</span>
                      </button>
                      {(u.activeSessionCount ?? 0) > 0 && !isSelf && (
                        <button
                          type="button"
                          disabled={revokeSessionsMut.isPending}
                          onClick={() => revokeSessionsMut.mutate(u._id)}
                          className="inline-flex min-h-[44px] items-center rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-xs font-semibold text-[#111827] hover:bg-white"
                        >
                          Sign Out Sessions
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isSelf}
                        title={isSelf ? 'You cannot remove your own account' : `Remove ${u.name}`}
                        onClick={() => setDeleteTarget(u)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 text-xs font-semibold text-[#B91C1C] hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {editingUser && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="user-access-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-6">
            <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
              <div>
                <h2 id="user-access-dialog-title" className="text-lg font-bold text-[#111827]">
                  Manage Permissions: {editingUser.name}
                </h2>
                <p className="text-xs text-[#475569]">{editingUser.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                aria-label="Close permissions dialog"
                className="min-h-[44px] min-w-[44px] rounded-xl p-2 text-[#475569] hover:bg-[#F8FAF9]"
              >
                <X className="mx-auto h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="edit-user-role" className="mb-1 block text-xs font-bold uppercase text-[#475569]">
                    Assigned Role
                  </label>
                  <select
                    id="edit-user-role"
                    value={editRoleSlug}
                    onChange={(e) => {
                      const nextSlug = e.target.value as RoleSlug;
                      const nextBase = rolePermissionsFor(nextSlug);
                      setEditRoleSlug(nextSlug);
                      setEditRevoked((prev) =>
                        nextSlug === 'super_admin'
                          ? []
                          : prev.filter((code) => nextBase.includes(code)),
                      );
                    }}
                    className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm capitalize"
                  >
                    {ROLE_SLUGS.map((r) => (
                      <option key={r} value={r}>
                        {r.replace('_', ' ')}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="mb-1 block text-xs font-bold uppercase text-[#475569]">
                    Account Status
                  </span>
                  <label className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm font-semibold text-[#111827]">
                    <input
                      type="checkbox"
                      checked={editIsActive}
                      disabled={editingIsSelf}
                      onChange={(e) => setEditIsActive(e.target.checked)}
                    />
                    <span>{editIsActive ? 'Active (can sign in)' : 'Disabled (access blocked)'}</span>
                  </label>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#111827]">User Permission Overrides</h3>
                    <p className="text-xs text-[#475569]">
                      Uncheck any permission to remove it specifically from this user.
                    </p>
                  </div>
                  {editRoleSlug !== 'super_admin' && editingRolePerms.length > 0 && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setEditRevoked([])}
                        className="min-h-[38px] rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#064E3B] hover:bg-[#F8FAF9]"
                      >
                        Restore All
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditRevoked([...editingRolePerms])}
                        className="min-h-[38px] rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 text-xs font-semibold text-[#B91C1C] hover:bg-red-100"
                      >
                        Remove All
                      </button>
                    </div>
                  )}
                </div>

                {editRoleSlug === 'super_admin' ? (
                  <p className="rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] p-3 text-xs font-medium text-[#475569]">
                    Super Admin retains all permissions across the system and cannot have individual permissions removed. Change the user&apos;s role first to restrict permissions.
                  </p>
                ) : editingRolePerms.length === 0 ? (
                  <p className="rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] p-3 text-xs font-medium text-[#475569]">
                    This role currently has no permissions enabled in Roles and Permissions.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {editingRolePerms.map((code) => {
                      const allowed = !editRevoked.includes(code);
                      return (
                        <label
                          key={code}
                          className={`flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
                            allowed
                              ? 'border-[#E2E8F0] bg-white text-[#111827]'
                              : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={allowed}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setEditRevoked((prev) => prev.filter((p) => p !== code));
                                } else {
                                  setEditRevoked((prev) =>
                                    prev.includes(code) ? prev : [...prev, code],
                                  );
                                }
                              }}
                            />
                            <span className="font-mono">{code}</span>
                          </span>
                          <span>{allowed ? 'Allowed' : 'Removed'}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-2.5 border-t border-[#E2E8F0] pt-4">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#475569] hover:text-[#111827]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={updateAccessMut.isPending}
                onClick={() =>
                  updateAccessMut.mutate({
                    id: editingUser._id,
                    nextRoleSlug: editRoleSlug,
                    isActive: editIsActive,
                    revokedPermissions: editRevoked,
                  })
                }
                className="min-h-[44px] rounded-xl bg-[#064E3B] px-5 text-sm font-semibold text-white hover:bg-[#047857] disabled:opacity-60"
              >
                {updateAccessMut.isPending ? 'Saving...' : 'Save Permissions'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        destructive
        title="Remove Admin User"
        description={
          deleteTarget
            ? `Permanently remove ${deleteTarget.name} (${deleteTarget.email})? They will immediately lose all admin access.`
            : ''
        }
        confirmLabel={deleteMut.isPending ? 'Removing...' : 'Remove User'}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteMut.mutate(deleteTarget._id);
        }}
      />
    </div>
  );
}

export function RolesAdminPage() {
  const qc = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);

  const query = useQuery({
    queryKey: ['admin-roles'],
    queryFn: () =>
      apiRequest<{
        roles: Array<{
          _id: string;
          name: string;
          slug: string;
          description?: string;
          permissionCodes: string[];
        }>;
        permissions: Array<{ _id: string; code: string; name: string; module: string }>;
      }>('/admin/roles'),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, permissionCodes }: { id: string; permissionCodes: string[] }) =>
      apiRequest(`/admin/roles/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ permissionCodes }),
      }),
    onSuccess: () => {
      pushToast({ title: 'Role permissions updated', variant: 'success' });
      void qc.invalidateQueries({ queryKey: ['admin-roles'] });
    },
  });

  if (query.isLoading) return <TableSkeleton />;

  const roles = query.data?.data?.roles ?? [];
  const permissions = query.data?.data?.permissions ?? [];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Roles and Permissions</h1>
      <div className="space-y-4">
        {roles.map((role) => (
          <div key={role._id} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <div>
              <h2 className="text-base font-bold text-[#064E3B]">{role.name}</h2>
              {role.description && <p className="text-xs text-[#475569]">{role.description}</p>}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {permissions.map((p) => {
                const checked = role.permissionCodes.includes(p.code);
                return (
                  <label key={p.code} className="flex items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      disabled={role.slug === 'super_admin'}
                      checked={checked}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? [...role.permissionCodes, p.code]
                          : role.permissionCodes.filter((c) => c !== p.code);
                        updateMut.mutate({ id: role._id, permissionCodes: next });
                      }}
                    />
                    <span>{p.code}</span>
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ActivityLogsPage() {
  const query = useQuery({
    queryKey: ['admin-activity-logs'],
    queryFn: () =>
      apiRequest<
        Array<{
          _id: string;
          actorName: string;
          actorEmail?: string;
          action: string;
          entityType: string;
          summary: string;
          createdAt: string;
        }>
      >('/admin/activity-logs?limit=100'),
  });

  if (query.isLoading) return <TableSkeleton />;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Activity Audit Logs</h1>
      <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
        <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
          <thead className="bg-[#F8FAF9] text-xs font-bold uppercase text-[#475569]">
            <tr>
              <th className="px-4 py-3">Timestamp (IST)</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Summary</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {(query.data?.data ?? []).map((log) => (
              <tr key={log._id}>
                <td className="px-4 py-3 text-xs text-[#475569]">
                  {new Date(log.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                </td>
                <td className="px-4 py-3 font-semibold">{log.actorName}</td>
                <td className="px-4 py-3 text-xs font-mono text-[#064E3B]">{log.action}</td>
                <td className="px-4 py-3">{log.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function SettingsAdminPage() {
  const qc = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);
  const currentUser = useAuthStore((s) => s.user);
  const [form, setForm] = useState<Partial<AdminSettingsDTO>>({});
  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState('587');
  const [smtpSecure, setSmtpSecure] = useState(false);
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPass, setSmtpPass] = useState('');
  const [smtpFrom, setSmtpFrom] = useState('Ijtema India <no-reply@ijtema.in>');
  const [loginOtpEnabled, setLoginOtpEnabled] = useState(true);
  const [clearPassword, setClearPassword] = useState(false);
  const [testEmailTo, setTestEmailTo] = useState('');

  const query = useQuery({
    queryKey: ['admin-settings'],
    queryFn: () => apiRequest<AdminSettingsDTO>('/admin/settings'),
  });

  useEffect(() => {
    const data = query.data?.data;
    if (!data) return;
    setForm(data);
    if (data.smtp) {
      setSmtpHost(data.smtp.host || '');
      setSmtpPort(String(data.smtp.port || 587));
      setSmtpSecure(Boolean(data.smtp.secure));
      setSmtpUser(data.smtp.user || '');
      setSmtpFrom(data.smtp.from || 'Ijtema India <no-reply@ijtema.in>');
      setLoginOtpEnabled(Boolean(data.smtp.loginOtpEnabled));
      setSmtpPass('');
      setClearPassword(false);
    }
  }, [query.data]);

  useEffect(() => {
    if (!testEmailTo && currentUser?.email) {
      setTestEmailTo(currentUser.email);
    }
  }, [currentUser?.email, testEmailTo]);

  const savePortalMut = useMutation({
    mutationFn: () =>
      apiRequest('/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          siteName: form.siteName,
          tagline: form.tagline,
          contactEmail: form.contactEmail,
          primaryColor: form.primaryColor,
          footerDescription: form.footerDescription,
          copyrightText: form.copyrightText,
          developerCredit: form.developerCredit,
          maintenanceMode: Boolean(form.maintenanceMode),
        }),
      }),
    onSuccess: () => {
      pushToast({ title: 'Portal identity & footer settings saved', variant: 'success' });
      void qc.invalidateQueries({ queryKey: ['admin-settings'] });
    },
    onError: (err) =>
      pushToast({ title: 'Save failed', description: (err as Error).message, variant: 'error' }),
  });

  const saveSmtpMut = useMutation({
    mutationFn: () =>
      apiRequest('/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          smtp: {
            host: smtpHost.trim(),
            port: Number(smtpPort) || 587,
            secure: smtpSecure,
            user: smtpUser.trim(),
            from: smtpFrom.trim() || 'Ijtema India <no-reply@ijtema.in>',
            loginOtpEnabled,
            ...(smtpPass.trim() ? { pass: smtpPass } : {}),
            ...(clearPassword ? { clearPassword: true } : {}),
          },
        }),
      }),
    onSuccess: () => {
      setSmtpPass('');
      setClearPassword(false);
      pushToast({ title: 'SMTP & Login OTP settings saved', variant: 'success' });
      void qc.invalidateQueries({ queryKey: ['admin-settings'] });
    },
    onError: (err) =>
      pushToast({ title: 'SMTP save failed', description: (err as Error).message, variant: 'error' }),
  });

  const testEmailMut = useMutation({
    mutationFn: () =>
      apiRequest('/admin/settings/test-email', {
        method: 'POST',
        body: JSON.stringify({
          to: testEmailTo.trim(),
          host: smtpHost.trim(),
          port: Number(smtpPort) || 587,
          secure: smtpSecure,
          user: smtpUser.trim(),
          from: smtpFrom.trim() || 'Ijtema India <no-reply@ijtema.in>',
          ...(smtpPass.trim() ? { pass: smtpPass } : {}),
        }),
      }),
    onSuccess: (res) => {
      pushToast({
        title: 'Test email sent',
        description: res.message || `Email delivered to ${testEmailTo}`,
        variant: 'success',
      });
    },
    onError: (err) =>
      pushToast({
        title: 'SMTP test failed',
        description: (err as Error).message,
        variant: 'error',
      }),
  });

  if (query.isLoading) return <TableSkeleton />;

  const smtpInfo = query.data?.data?.smtp;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[#111827]">Website &amp; Email Settings</h1>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          savePortalMut.mutate();
        }}
        className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-6"
      >
          <h2 className="text-base font-bold text-[#111827]">Portal Identity &amp; Footer</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="set-sitename" className="mb-1 block text-sm font-semibold">
                Site Name
              </label>
              <input
                id="set-sitename"
                value={form.siteName ?? ''}
                onChange={(e) => setForm({ ...form, siteName: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="set-tagline" className="mb-1 block text-sm font-semibold">
                Tagline
              </label>
              <input
                id="set-tagline"
                value={form.tagline ?? ''}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="set-email" className="mb-1 block text-sm font-semibold">
                Contact Email
              </label>
              <input
                id="set-email"
                value={form.contactEmail ?? ''}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="set-primary" className="mb-1 block text-sm font-semibold">
                Primary Color
              </label>
              <input
                id="set-primary"
                value={form.primaryColor ?? '#064E3B'}
                onChange={(e) => setForm({ ...form, primaryColor: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="set-footer" className="mb-1 block text-sm font-semibold">
              Footer Description
            </label>
            <textarea
              id="set-footer"
              rows={2}
              value={form.footerDescription ?? ''}
              onChange={(e) => setForm({ ...form, footerDescription: e.target.value })}
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] p-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="set-copyright" className="mb-1 block text-sm font-semibold">
                Copyright Text
              </label>
              <input
                id="set-copyright"
                value={form.copyrightText ?? ''}
                onChange={(e) => setForm({ ...form, copyrightText: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="set-credit" className="mb-1 block text-sm font-semibold">
                Developer &amp; Management Credit
              </label>
              <input
                id="set-credit"
                value={form.developerCredit ?? 'Developed and managed by SpaceOn Technology'}
                onChange={(e) => setForm({ ...form, developerCredit: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
              />
            </div>
          </div>

          <label className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={Boolean(form.maintenanceMode)}
              onChange={(e) => setForm({ ...form, maintenanceMode: e.target.checked })}
            />
            <span>Enable Maintenance Mode on Public Portal</span>
          </label>

          <div className="flex justify-end border-t border-[#E2E8F0] pt-4">
            <button
              type="submit"
              disabled={savePortalMut.isPending}
              className="min-h-[44px] rounded-xl bg-[#064E3B] px-6 text-sm font-semibold text-white hover:bg-[#047857] disabled:opacity-60"
            >
              {savePortalMut.isPending ? 'Saving...' : 'Save Portal Settings'}
            </button>
          </div>
      </form>

      <NavigationMenuManager embedded />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveSmtpMut.mutate();
        }}
        className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-6"
      >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-[#111827]">
                <Mail className="h-4 w-4 text-[#064E3B]" aria-hidden="true" />
                <span>SMTP Email &amp; Login OTP (no-reply@ijtema.in)</span>
              </h2>
              <p className="mt-1 text-xs text-[#475569]">
                First-time login uses email and password directly. Once SMTP credentials are saved below, Login Email OTP activates automatically.
              </p>
            </div>
            {smtpInfo?.configured ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#E8F5EC] px-3 py-1 text-xs font-semibold text-[#064E3B]">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Configured ({smtpInfo.source === 'database' ? 'Admin Panel' : 'Environment'})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#F8FAF9] px-3 py-1 text-xs font-semibold text-[#475569]">
                Not configured yet
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="smtp-host" className="mb-1 block text-sm font-semibold">
                SMTP Host
              </label>
              <input
                id="smtp-host"
                value={smtpHost}
                onChange={(e) => setSmtpHost(e.target.value)}
                placeholder="smtp.hostinger.com"
                className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="smtp-port" className="mb-1 block text-sm font-semibold">
                SMTP Port
              </label>
              <input
                id="smtp-port"
                type="number"
                value={smtpPort}
                onChange={(e) => {
                  const val = e.target.value;
                  setSmtpPort(val);
                  if (val === '465') setSmtpSecure(true);
                  if (val === '587') setSmtpSecure(false);
                }}
                placeholder="465 or 587"
                className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="smtp-user" className="mb-1 block text-sm font-semibold">
                SMTP Username
              </label>
              <input
                id="smtp-user"
                value={smtpUser}
                onChange={(e) => setSmtpUser(e.target.value)}
                placeholder="no-reply@ijtema.in"
                autoComplete="off"
                className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
              />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label htmlFor="smtp-pass" className="block text-sm font-semibold">
                  SMTP Password
                </label>
                {smtpInfo?.hasPassword && !clearPassword && (
                  <button
                    type="button"
                    onClick={() => {
                      setClearPassword(true);
                      setSmtpPass('');
                    }}
                    className="text-xs font-semibold text-[#B91C1C] hover:underline"
                  >
                    Clear saved password
                  </button>
                )}
              </div>
              <input
                id="smtp-pass"
                type="password"
                value={smtpPass}
                onChange={(e) => {
                  setSmtpPass(e.target.value);
                  if (e.target.value) setClearPassword(false);
                }}
                autoComplete="new-password"
                placeholder={
                  smtpInfo?.hasPassword && !clearPassword
                    ? 'Saved securely (leave blank to keep)'
                    : 'Enter SMTP mailbox password'
                }
                className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="smtp-from" className="mb-1 block text-sm font-semibold">
                Sender From Address
              </label>
              <input
                id="smtp-from"
                value={smtpFrom}
                onChange={(e) => setSmtpFrom(e.target.value)}
                placeholder="Ijtema India <no-reply@ijtema.in>"
                className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6">
            <label className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#111827]">
              <input
                type="checkbox"
                checked={smtpSecure}
                onChange={(e) => setSmtpSecure(e.target.checked)}
              />
              <span>Use SSL/TLS (usually port 465)</span>
            </label>
            <label className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#111827]">
              <input
                type="checkbox"
                checked={loginOtpEnabled}
                onChange={(e) => setLoginOtpEnabled(e.target.checked)}
              />
              <span>Require Email OTP on Admin Sign In</span>
            </label>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] p-4">
            <p className="text-xs font-bold uppercase text-[#475569]">Verify SMTP Delivery Before Logging Out</p>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <label htmlFor="smtp-test-to" className="sr-only">
                Test recipient email
              </label>
              <input
                id="smtp-test-to"
                type="email"
                value={testEmailTo}
                onChange={(e) => setTestEmailTo(e.target.value)}
                placeholder="recipient@example.com"
                className="min-h-[44px] flex-1 rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm"
              />
              <button
                type="button"
                disabled={testEmailMut.isPending || !testEmailTo.trim()}
                onClick={() => testEmailMut.mutate()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#064E3B] bg-white px-4 text-sm font-semibold text-[#064E3B] hover:bg-[#E8F5EC] disabled:opacity-50"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>{testEmailMut.isPending ? 'Sending Test...' : 'Send Test Email'}</span>
              </button>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#E2E8F0] pt-4">
            <button
              type="submit"
              disabled={saveSmtpMut.isPending}
              className="min-h-[44px] rounded-xl bg-[#064E3B] px-6 text-sm font-semibold text-white hover:bg-[#047857] disabled:opacity-60"
            >
              {saveSmtpMut.isPending ? 'Saving...' : 'Save SMTP Settings'}
            </button>
          </div>
      </form>
    </div>
  );
}
