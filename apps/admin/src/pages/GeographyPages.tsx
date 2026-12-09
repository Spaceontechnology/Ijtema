import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { CityDTO, DistrictDTO, StateDTO, VenueDTO } from '@ijtema/shared';
import { apiRequest } from '../services/adminApi';
import { useToastStore } from '../stores/useToastStore';
import { TableSkeleton } from '../components/AdminUI';

export function StatesAdminPage() {
  const qc = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [type, setType] = useState<'state' | 'union_territory'>('state');

  const query = useQuery({
    queryKey: ['admin-states'],
    queryFn: () => apiRequest<StateDTO[]>('/admin/states'),
  });

  const createMut = useMutation({
    mutationFn: () =>
      apiRequest('/admin/states', {
        method: 'POST',
        body: JSON.stringify({ name, code, type }),
      }),
    onSuccess: () => {
      setName('');
      setCode('');
      pushToast({ title: 'State added', variant: 'success' });
      void qc.invalidateQueries({ queryKey: ['admin-states'] });
    },
    onError: (err) => pushToast({ title: 'Error', description: (err as Error).message, variant: 'error' }),
  });

  const toggleMut = useMutation({
    mutationFn: (st: StateDTO) =>
      apiRequest(`/admin/states/${st._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !st.isActive }),
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin-states'] }),
  });

  if (query.isLoading) return <TableSkeleton />;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">States & Union Territories</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          createMut.mutate();
        }}
        className="grid grid-cols-1 gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:grid-cols-4"
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="State name"
          required
          className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
        />
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Code (e.g. GJ)"
          required
          className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm uppercase"
        />
        <select
          value={type}
          onChange={(e) => setType(e.target.value as 'state' | 'union_territory')}
          className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
        >
          <option value="state">State</option>
          <option value="union_territory">Union Territory</option>
        </select>
        <button
          type="submit"
          className="min-h-[44px] rounded-xl bg-[#064E3B] px-4 text-sm font-semibold text-white"
        >
          Add State
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
        <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
          <thead className="bg-[#F8FAF9] text-xs font-bold uppercase text-[#475569]">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {(query.data?.data ?? []).map((st) => (
              <tr key={st._id}>
                <td className="px-4 py-3 font-semibold">{st.name}</td>
                <td className="px-4 py-3">{st.code}</td>
                <td className="px-4 py-3 capitalize">{st.type.replace('_', ' ')}</td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleMut.mutate(st)}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                      st.isActive ? 'bg-[#E8F5EC] text-[#064E3B]' : 'bg-slate-100 text-[#475569]'
                    }`}
                  >
                    {st.isActive ? 'Active' : 'Hidden'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function DistrictsAdminPage() {
  const qc = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);
  const [name, setName] = useState('');
  const [stateId, setStateId] = useState('');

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
      apiRequest('/admin/districts', {
        method: 'POST',
        body: JSON.stringify({ name, state: stateId }),
      }),
    onSuccess: () => {
      setName('');
      pushToast({ title: 'District added', variant: 'success' });
      void qc.invalidateQueries({ queryKey: ['admin-districts'] });
    },
    onError: (err) => pushToast({ title: 'Error', description: (err as Error).message, variant: 'error' }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => apiRequest(`/admin/districts/${id}`, { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin-districts'] }),
  });

  if (distQuery.isLoading) return <TableSkeleton />;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Districts</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          createMut.mutate();
        }}
        className="grid grid-cols-1 gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:grid-cols-3"
      >
        <select
          value={stateId}
          onChange={(e) => setStateId(e.target.value)}
          required
          className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
        >
          <option value="">Select parent state</option>
          {(statesQuery.data?.data ?? []).map((s) => (
            <option key={s._id} value={s._id}>
              {s.name}
            </option>
          ))}
        </select>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="District name"
          required
          className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
        />
        <button
          type="submit"
          className="min-h-[44px] rounded-xl bg-[#064E3B] px-4 text-sm font-semibold text-white"
        >
          Add District
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
        <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
          <thead className="bg-[#F8FAF9] text-xs font-bold uppercase text-[#475569]">
            <tr>
              <th className="px-4 py-3">District</th>
              <th className="px-4 py-3">Parent State</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {(distQuery.data?.data ?? []).map((d) => (
              <tr key={d._id}>
                <td className="px-4 py-3 font-semibold">{d.name}</td>
                <td className="px-4 py-3">{typeof d.state === 'object' ? d.state.name : ''}</td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    aria-label={`Delete ${d.name}`}
                    onClick={() => deleteMut.mutate(d._id)}
                    className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-red-200 text-[#DC2626]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function CitiesAdminPage() {
  const qc = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);
  const [name, setName] = useState('');
  const [stateId, setStateId] = useState('');
  const [districtId, setDistrictId] = useState('');

  const statesQuery = useQuery({
    queryKey: ['admin-states'],
    queryFn: () => apiRequest<StateDTO[]>('/admin/states'),
  });
  const distQuery = useQuery({
    queryKey: ['admin-districts-for-city', stateId],
    queryFn: () => apiRequest<DistrictDTO[]>(`/admin/districts?state=${stateId}`),
    enabled: Boolean(stateId),
  });
  const citiesQuery = useQuery({
    queryKey: ['admin-cities'],
    queryFn: () => apiRequest<CityDTO[]>('/admin/cities'),
  });

  const createMut = useMutation({
    mutationFn: () =>
      apiRequest('/admin/cities', {
        method: 'POST',
        body: JSON.stringify({ name, state: stateId, district: districtId }),
      }),
    onSuccess: () => {
      setName('');
      pushToast({ title: 'City / Town added', variant: 'success' });
      void qc.invalidateQueries({ queryKey: ['admin-cities'] });
    },
    onError: (err) => pushToast({ title: 'Error', description: (err as Error).message, variant: 'error' }),
  });

  if (citiesQuery.isLoading) return <TableSkeleton />;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Cities, Towns & Local Areas</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          createMut.mutate();
        }}
        className="grid grid-cols-1 gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:grid-cols-4"
      >
        <select
          value={stateId}
          onChange={(e) => {
            setStateId(e.target.value);
            setDistrictId('');
          }}
          required
          className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
        >
          <option value="">State</option>
          {(statesQuery.data?.data ?? []).map((s) => (
            <option key={s._id} value={s._id}>
              {s.name}
            </option>
          ))}
        </select>
        <select
          value={districtId}
          disabled={!stateId}
          onChange={(e) => setDistrictId(e.target.value)}
          required
          className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
        >
          <option value="">District</option>
          {(distQuery.data?.data ?? []).map((d) => (
            <option key={d._id} value={d._id}>
              {d.name}
            </option>
          ))}
        </select>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="City or village name"
          required
          className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
        />
        <button type="submit" className="min-h-[44px] rounded-xl bg-[#064E3B] px-4 text-sm font-semibold text-white">
          Add City
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
        <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
          <thead className="bg-[#F8FAF9] text-xs font-bold uppercase text-[#475569]">
            <tr>
              <th className="px-4 py-3">City / Local Area</th>
              <th className="px-4 py-3">District</th>
              <th className="px-4 py-3">State</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {(citiesQuery.data?.data ?? []).map((c) => (
              <tr key={c._id}>
                <td className="px-4 py-3 font-semibold">{c.name}</td>
                <td className="px-4 py-3">{typeof c.district === 'object' ? c.district.name : ''}</td>
                <td className="px-4 py-3">{typeof c.state === 'object' ? c.state.name : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function VenuesAdminPage() {
  const qc = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [stateId, setStateId] = useState('');
  const [districtId, setDistrictId] = useState('');

  const statesQuery = useQuery({
    queryKey: ['admin-states'],
    queryFn: () => apiRequest<StateDTO[]>('/admin/states'),
  });
  const distQuery = useQuery({
    queryKey: ['admin-districts-for-venue', stateId],
    queryFn: () => apiRequest<DistrictDTO[]>(`/admin/districts?state=${stateId}`),
    enabled: Boolean(stateId),
  });
  const venuesQuery = useQuery({
    queryKey: ['admin-venues'],
    queryFn: () => apiRequest<VenueDTO[]>('/admin/venues'),
  });

  const createMut = useMutation({
    mutationFn: () =>
      apiRequest('/admin/venues', {
        method: 'POST',
        body: JSON.stringify({ name, address, state: stateId, district: districtId }),
      }),
    onSuccess: () => {
      setName('');
      setAddress('');
      pushToast({ title: 'Venue added', variant: 'success' });
      void qc.invalidateQueries({ queryKey: ['admin-venues'] });
    },
    onError: (err) => pushToast({ title: 'Error', description: (err as Error).message, variant: 'error' }),
  });

  if (venuesQuery.isLoading) return <TableSkeleton />;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Venues</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          createMut.mutate();
        }}
        className="grid grid-cols-1 gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:grid-cols-2"
      >
        <select
          value={stateId}
          onChange={(e) => {
            setStateId(e.target.value);
            setDistrictId('');
          }}
          required
          className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
        >
          <option value="">Select state</option>
          {(statesQuery.data?.data ?? []).map((s) => (
            <option key={s._id} value={s._id}>
              {s.name}
            </option>
          ))}
        </select>
        <select
          value={districtId}
          disabled={!stateId}
          onChange={(e) => setDistrictId(e.target.value)}
          required
          className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
        >
          <option value="">Select district</option>
          {(distQuery.data?.data ?? []).map((d) => (
            <option key={d._id} value={d._id}>
              {d.name}
            </option>
          ))}
        </select>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Venue name"
          required
          className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
        />
        <input
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Venue address"
          required
          className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
        />
        <button
          type="submit"
          className="min-h-[44px] rounded-xl bg-[#064E3B] px-5 text-sm font-semibold text-white sm:w-fit"
        >
          Add Venue
        </button>
      </form>

      <div className="space-y-2.5">
        {(venuesQuery.data?.data ?? []).map((v) => (
          <div key={v._id} className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
            <p className="font-semibold text-[#111827]">{v.name}</p>
            <p className="text-sm text-[#475569]">{v.address}</p>
            <p className="mt-1 text-xs text-[#064E3B]">
              {typeof v.district === 'object' ? v.district.name : ''},{' '}
              {typeof v.state === 'object' ? v.state.name : ''}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
