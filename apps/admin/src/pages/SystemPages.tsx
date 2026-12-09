import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { ROLE_SLUGS, type DistrictDTO, type PublicSettingsDTO, type StateDTO, type UserSummaryDTO } from '@ijtema/shared';
import { apiRequest } from '../services/adminApi';
import { useToastStore } from '../stores/useToastStore';
import { TableSkeleton } from '../components/AdminUI';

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
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [roleSlug, setRoleSlug] = useState<(typeof ROLE_SLUGS)[number]>('state_admin');
  const [assignedState, setAssignedState] = useState('');
  const [assignedDistrict, setAssignedDistrict] = useState('');

  const usersQuery = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => apiRequest<UserSummaryDTO[]>('/admin/users'),
  });
  const statesQuery = useQuery({
    queryKey: ['admin-states'],
    queryFn: () => apiRequest<StateDTO[]>('/admin/states'),
  });
  const distQuery = useQuery({
    queryKey: ['admin-districts'],
    queryFn: () => apiRequest<DistrictDTO[]>('/admin/districts'),
  });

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

  if (usersQuery.isLoading) return <TableSkeleton />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Users & Scope Assignments</h1>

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
          onChange={(e) => setRoleSlug(e.target.value as (typeof ROLE_SLUGS)[number])}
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
          className="min-h-[44px] rounded-xl bg-[#064E3B] px-5 text-sm font-semibold text-white sm:w-fit"
        >
          Create Admin User
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
        <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
          <thead className="bg-[#F8FAF9] text-xs font-bold uppercase text-[#475569]">
            <tr>
              <th className="px-4 py-3">Name & Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Scope</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {(usersQuery.data?.data ?? []).map((u) => (
              <tr key={u._id}>
                <td className="px-4 py-3">
                  <p className="font-semibold">{u.name}</p>
                  <p className="text-xs text-[#475569]">{u.email}</p>
                </td>
                <td className="px-4 py-3 font-semibold text-[#064E3B]">{u.role.name}</td>
                <td className="px-4 py-3 text-xs text-[#475569]">
                  {u.assignedStates?.map((s) => s.name).join(', ') ||
                    u.assignedDistricts?.map((d) => d.name).join(', ') ||
                    'Global'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
  const [form, setForm] = useState<Partial<PublicSettingsDTO>>({});

  const query = useQuery({
    queryKey: ['admin-settings'],
    queryFn: () => apiRequest<PublicSettingsDTO>('/admin/settings'),
  });

  useEffect(() => {
    if (query.data?.data) setForm(query.data.data);
  }, [query.data]);

  const saveMut = useMutation({
    mutationFn: () =>
      apiRequest('/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify(form),
      }),
    onSuccess: () => {
      pushToast({ title: 'Website settings saved', variant: 'success' });
      void qc.invalidateQueries({ queryKey: ['admin-settings'] });
    },
  });

  if (query.isLoading) return <TableSkeleton />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Website Settings</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveMut.mutate();
        }}
        className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-6"
      >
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

        <label className="inline-flex items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            checked={Boolean(form.maintenanceMode)}
            onChange={(e) => setForm({ ...form, maintenanceMode: e.target.checked })}
          />
          <span>Enable Maintenance Mode on Public Portal</span>
        </label>

        <div>
          <button
            type="submit"
            className="min-h-[44px] rounded-xl bg-[#064E3B] px-6 text-sm font-semibold text-white"
          >
            Save Settings
          </button>
        </div>
      </form>
    </div>
  );
}
