import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import { ArrowLeft, ArrowRight, Plus, Save, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  APP_TIMEZONE,
  FACILITY_KEYS,
  SESSION_CATEGORIES,
  type DistrictDTO,
  type EventCategoryDTO,
  type EventContactDTO,
  type EventDocumentDTO,
  type EventFacilityDTO,
  type EventScheduleDTO,
  type IjtemaEventDTO,
  type StateDTO,
} from '@ijtema/shared';
import { apiRequest } from '../services/adminApi';
import { useToastStore } from '../stores/useToastStore';
import { TableSkeleton } from '../components/AdminUI';

dayjs.extend(utc);
dayjs.extend(timezone);

const STEPS = [
  'Basic Info',
  'Dates & Timings',
  'Location',
  'Programme',
  'Facilities',
  'Guidelines',
  'Contacts',
  'Media & Downloads',
  'SEO & Languages',
  'Preview & Publish',
] as const;

const DEFAULT_FACILITIES: EventFacilityDTO[] = FACILITY_KEYS.map((key) => ({
  key,
  label: key
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' '),
  available: false,
  details: '',
}));

function toIstInput(iso?: string): string {
  if (!iso) return '';
  return dayjs(iso).tz(APP_TIMEZONE).format('YYYY-MM-DDTHH:mm');
}

function fromIstInput(val: string): string {
  if (!val) return '';
  return dayjs.tz(val, APP_TIMEZONE).toISOString();
}

export function EventWizardPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);

  const [step, setStep] = useState(0);
  const [uploadingTarget, setUploadingTarget] = useState<'poster' | 'venue_map' | 'document' | null>(null);
  const [form, setForm] = useState({
    title: '',
    slug: '',
    summary: '',
    description: '',
    category: '',
    state: '',
    district: '',
    venueName: '',
    venueAddress: '',
    latitude: '',
    longitude: '',
    googleMapsUrl: '',
    nearbyRailwayStation: '',
    nearbyBusStation: '',
    transportInstructions: '',
    entryExitInfo: '',
    parkingInfo: '',
    startIst: '',
    endIst: '',
    organizerName: '',
    importantInstructions: '',
    overrideStatus: 'none' as 'none' | 'postponed' | 'cancelled',
    postponedReason: '',
    cancelledReason: '',
    finalDuaAvailable: false,
    finalDuaDate: '',
    finalDuaTime: '',
    finalDuaInstructions: '',
    schedules: [] as EventScheduleDTO[],
    facilities: DEFAULT_FACILITIES,
    guidelines: [] as string[],
    newGuideline: '',
    contacts: [] as EventContactDTO[],
    documents: [] as EventDocumentDTO[],
    posterUrl: '',
    isFeatured: false,
    isVerified: false,
    isSampleData: false,
    displayPriority: 0,
    metaTitle: '',
    metaDescription: '',
    hiTitle: '',
    guTitle: '',
    urTitle: '',
  });

  const [statesQuery, categoriesQuery] = [
    useQuery({
      queryKey: ['admin-states'],
      queryFn: () => apiRequest<StateDTO[]>('/admin/states'),
    }),
    useQuery({
      queryKey: ['admin-categories'],
      queryFn: () => apiRequest<EventCategoryDTO[]>('/admin/categories'),
    }),
  ];

  const districtsQuery = useQuery({
    queryKey: ['admin-districts-by-state', form.state],
    queryFn: () => apiRequest<DistrictDTO[]>(`/admin/districts?state=${form.state}`),
    enabled: Boolean(form.state),
  });

  const existingQuery = useQuery({
    queryKey: ['admin-event-detail', id],
    queryFn: () => apiRequest<IjtemaEventDTO>(`/admin/events/${id}`),
    enabled: isEdit,
  });

  useEffect(() => {
    const ev = existingQuery.data?.data;
    if (!ev) return;

    const mergedFacilities = DEFAULT_FACILITIES.map((def) => {
      const match = ev.facilities?.find((f) => f.key === def.key);
      return match ? { ...def, ...match } : def;
    });

    setForm((prev) => ({
      ...prev,
      title: ev.title,
      slug: ev.slug,
      summary: ev.summary,
      description: ev.description,
      category: typeof ev.category === 'object' ? ev.category._id : ev.category,
      state: typeof ev.state === 'object' ? ev.state._id : String(ev.state),
      district: typeof ev.district === 'object' ? ev.district._id : String(ev.district),
      venueName: ev.venueName,
      venueAddress: ev.venueAddress,
      latitude: ev.latitude !== undefined ? String(ev.latitude) : '',
      longitude: ev.longitude !== undefined ? String(ev.longitude) : '',
      googleMapsUrl: ev.googleMapsUrl ?? '',
      nearbyRailwayStation: ev.nearbyRailwayStation ?? '',
      nearbyBusStation: ev.nearbyBusStation ?? '',
      transportInstructions: ev.transportInstructions ?? '',
      entryExitInfo: ev.entryExitInfo ?? '',
      parkingInfo: ev.parkingInfo ?? '',
      startIst: toIstInput(ev.startDateTime),
      endIst: toIstInput(ev.endDateTime),
      organizerName: ev.organizerName,
      importantInstructions: ev.importantInstructions ?? '',
      overrideStatus: ev.overrideStatus,
      postponedReason: ev.postponedReason ?? '',
      cancelledReason: ev.cancelledReason ?? '',
      finalDuaAvailable: Boolean(ev.finalDua?.available),
      finalDuaDate: ev.finalDua?.date ?? '',
      finalDuaTime: ev.finalDua?.time ?? '',
      finalDuaInstructions: ev.finalDua?.instructions ?? '',
      schedules: ev.schedules ?? [],
      facilities: mergedFacilities,
      guidelines: ev.guidelines ?? [],
      contacts: ev.contacts ?? [],
      documents: ev.documents ?? [],
      posterUrl: ev.posterUrl ?? '',
      isFeatured: ev.isFeatured,
      isVerified: ev.isVerified,
      isSampleData: ev.isSampleData,
      displayPriority: ev.displayPriority,
      metaTitle: ev.seo?.metaTitle ?? '',
      metaDescription: ev.seo?.metaDescription ?? '',
      hiTitle: ev.translations?.hi?.title ?? '',
      guTitle: ev.translations?.gu?.title ?? '',
      urTitle: ev.translations?.ur?.title ?? '',
    }));
  }, [existingQuery.data]);

  const saveMutation = useMutation({
    mutationFn: (publicationStatus: 'draft' | 'pending_approval' | 'published') => {
      const payload = {
        title: form.title,
        slug: form.slug || undefined,
        summary: form.summary,
        description: form.description,
        category: form.category,
        state: form.state,
        district: form.district,
        venueName: form.venueName,
        venueAddress: form.venueAddress,
        latitude: form.latitude ? Number(form.latitude) : null,
        longitude: form.longitude ? Number(form.longitude) : null,
        googleMapsUrl: form.googleMapsUrl,
        nearbyRailwayStation: form.nearbyRailwayStation,
        nearbyBusStation: form.nearbyBusStation,
        transportInstructions: form.transportInstructions,
        entryExitInfo: form.entryExitInfo,
        parkingInfo: form.parkingInfo,
        startDateTime: fromIstInput(form.startIst),
        endDateTime: fromIstInput(form.endIst),
        organizerName: form.organizerName,
        importantInstructions: form.importantInstructions,
        overrideStatus: form.overrideStatus,
        postponedReason: form.postponedReason,
        cancelledReason: form.cancelledReason,
        finalDua: {
          available: form.finalDuaAvailable,
          date: form.finalDuaDate,
          time: form.finalDuaTime,
          instructions: form.finalDuaInstructions,
        },
        schedules: form.schedules,
        facilities: form.facilities.filter((f) => f.available),
        guidelines: form.guidelines,
        contacts: form.contacts,
        documents: form.documents,
        posterUrl: form.posterUrl,
        publicationStatus,
        isFeatured: form.isFeatured,
        isVerified: form.isVerified,
        isSampleData: form.isSampleData,
        displayPriority: Number(form.displayPriority) || 0,
        seo: {
          metaTitle: form.metaTitle,
          metaDescription: form.metaDescription,
        },
        translations: {
          en: { title: form.title },
          ...(form.hiTitle ? { hi: { title: form.hiTitle } } : {}),
          ...(form.guTitle ? { gu: { title: form.guTitle } } : {}),
          ...(form.urTitle ? { ur: { title: form.urTitle } } : {}),
        },
      };

      return isEdit
        ? apiRequest<IjtemaEventDTO>(`/admin/events/${id}`, {
            method: 'PATCH',
            body: JSON.stringify(payload),
          })
        : apiRequest<IjtemaEventDTO>('/admin/events', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
    },
    onSuccess: (res) => {
      pushToast({ title: res.message || 'Event saved', variant: 'success' });
      void queryClient.invalidateQueries({ queryKey: ['admin-events'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      navigate('/events');
    },
    onError: (err) => {
      pushToast({ title: 'Could not save event', description: (err as Error).message, variant: 'error' });
    },
  });

  const handleFileUpload = async (file: File, target: 'poster' | 'venue_map' | 'document') => {
    setUploadingTarget(target);
    const fd = new FormData();
    fd.append('file', file);
    fd.append(
      'title',
      target === 'venue_map' ? `${form.title || 'Ijtema'} Venue Layout Map` : file.name,
    );
    fd.append('altText', target === 'venue_map' ? `${form.title || 'Ijtema'} campus layout map` : file.name);
    fd.append('kind', target === 'poster' ? 'poster' : file.type.startsWith('image/') ? 'image' : 'document');
    try {
      const res = await apiRequest<{ url: string; mimeType: string; sizeBytes: number }>(
        '/admin/media',
        { method: 'POST', body: fd },
      );
      if (target === 'poster') {
        setForm((p) => ({ ...p, posterUrl: res.data.url }));
      } else {
        const docType: EventDocumentDTO['docType'] =
          target === 'venue_map'
            ? 'venue_map'
            : file.type.includes('pdf')
              ? 'programme_pdf'
              : 'other';
        setForm((p) => ({
          ...p,
          documents: [
            ...p.documents,
            {
              title: target === 'venue_map' ? `${p.title || 'Ijtema'} Campus Map` : file.name,
              docType,
              url: res.data.url,
              mimeType: res.data.mimeType,
              sizeBytes: res.data.sizeBytes,
            },
          ],
        }));
      }
      pushToast({
        title: target === 'venue_map' ? 'Venue map uploaded' : 'File uploaded',
        description: isEdit ? 'Click Save Changes below to update the live listing.' : undefined,
        variant: 'success',
      });
    } catch (err) {
      pushToast({ title: 'Upload failed', description: (err as Error).message, variant: 'error' });
    } finally {
      setUploadingTarget(null);
    }
  };

  if (isEdit && existingQuery.isLoading) return <TableSkeleton rows={8} />;

  const states = statesQuery.data?.data ?? [];
  const categories = categoriesQuery.data?.data ?? [];
  const districts = districtsQuery.data?.data ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#111827]">
          {isEdit ? `Edit Ijtema: ${form.title || ''}` : 'Create New Ijtema'}
        </h1>
        <p className="text-sm text-[#475569]">
          Step {step + 1} of {STEPS.length}: {STEPS[step]}
        </p>
      </div>

      {/* Stepper Nav */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#E2E8F0] bg-white p-3">
        {STEPS.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => setStep(idx)}
            className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold ${
              step === idx
                ? 'bg-[#064E3B] text-white'
                : idx < step
                  ? 'bg-[#E8F5EC] text-[#064E3B]'
                  : 'bg-[#F8FAF9] text-[#475569]'
            }`}
          >
            {idx + 1}. {label}
          </button>
        ))}
      </div>

      {/* Step Panel */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-5">
        {step === 0 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="ev-title" className="mb-1 block text-sm font-semibold">
                  Event Title
                </label>
                <input
                  id="ev-title"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Vadodara District Ijtema"
                  className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="ev-category" className="mb-1 block text-sm font-semibold">
                  Event Category
                </label>
                <select
                  id="ev-category"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
                >
                  <option value="">Select category</option>
                  {categories.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="ev-organizer" className="mb-1 block text-sm font-semibold">
                Organizer Name
              </label>
              <input
                id="ev-organizer"
                value={form.organizerName}
                onChange={(e) => setForm({ ...form, organizerName: e.target.value })}
                placeholder="Authorized organizing committee"
                className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="ev-summary" className="mb-1 block text-sm font-semibold">
                Short Summary
              </label>
              <textarea
                id="ev-summary"
                rows={2}
                value={form.summary}
                onChange={(e) => setForm({ ...form, summary: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] p-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="ev-description" className="mb-1 block text-sm font-semibold">
                Full Description
              </label>
              <textarea
                id="ev-description"
                rows={4}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] p-3 text-sm"
              />
            </div>

            <div className="flex flex-wrap gap-6 pt-1">
              <label className="inline-flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={form.isFeatured}
                  onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                />
                <span>Featured Event</span>
              </label>
              <label className="inline-flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={form.isVerified}
                  onChange={(e) => setForm({ ...form, isVerified: e.target.checked })}
                />
                <span>Verified Listing</span>
              </label>
              <label className="inline-flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={form.isSampleData}
                  onChange={(e) => setForm({ ...form, isSampleData: e.target.checked })}
                />
                <span>Mark as Sample Data</span>
              </label>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <p className="rounded-xl bg-[#E8F5EC] p-3 text-xs font-semibold text-[#064E3B]">
              Enter dates and times in Indian Standard Time (IST, Asia/Kolkata). They are stored in UTC and evaluated automatically.
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="ev-start" className="mb-1 block text-sm font-semibold">
                  Start Date & Time (IST)
                </label>
                <input
                  id="ev-start"
                  type="datetime-local"
                  value={form.startIst}
                  onChange={(e) => setForm({ ...form, startIst: e.target.value })}
                  className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="ev-end" className="mb-1 block text-sm font-semibold">
                  End Date & Time (IST)
                </label>
                <input
                  id="ev-end"
                  type="datetime-local"
                  value={form.endIst}
                  onChange={(e) => setForm({ ...form, endIst: e.target.value })}
                  className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="ev-override" className="mb-1 block text-sm font-semibold">
                  Status Override
                </label>
                <select
                  id="ev-override"
                  value={form.overrideStatus}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      overrideStatus: e.target.value as 'none' | 'postponed' | 'cancelled',
                    })
                  }
                  className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
                >
                  <option value="none">Automatic (Date/Time Driven)</option>
                  <option value="postponed">Postponed (Override)</option>
                  <option value="cancelled">Cancelled (Override)</option>
                </select>
              </div>
              {form.overrideStatus === 'postponed' && (
                <div>
                  <label htmlFor="ev-postpone-reason" className="mb-1 block text-sm font-semibold">
                    Postponement Reason
                  </label>
                  <input
                    id="ev-postpone-reason"
                    value={form.postponedReason}
                    onChange={(e) => setForm({ ...form, postponedReason: e.target.value })}
                    className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
                  />
                </div>
              )}
              {form.overrideStatus === 'cancelled' && (
                <div>
                  <label htmlFor="ev-cancel-reason" className="mb-1 block text-sm font-semibold">
                    Cancellation Reason
                  </label>
                  <input
                    id="ev-cancel-reason"
                    value={form.cancelledReason}
                    onChange={(e) => setForm({ ...form, cancelledReason: e.target.value })}
                    className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
                  />
                </div>
              )}
            </div>

            <div className="border-t border-[#E2E8F0] pt-4 space-y-3">
              <label className="inline-flex items-center gap-2 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={form.finalDuaAvailable}
                  onChange={(e) => setForm({ ...form, finalDuaAvailable: e.target.checked })}
                />
                <span>Include Dedicated Final Dua Schedule</span>
              </label>
              {form.finalDuaAvailable && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    type="date"
                    value={form.finalDuaDate}
                    onChange={(e) => setForm({ ...form, finalDuaDate: e.target.value })}
                    className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
                  />
                  <input
                    type="text"
                    placeholder="e.g. 11:30 AM IST"
                    value={form.finalDuaTime}
                    onChange={(e) => setForm({ ...form, finalDuaTime: e.target.value })}
                    className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Final Dua instructions"
                    value={form.finalDuaInstructions}
                    onChange={(e) => setForm({ ...form, finalDuaInstructions: e.target.value })}
                    className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="ev-state" className="mb-1 block text-sm font-semibold">
                  State / Union Territory
                </label>
                <select
                  id="ev-state"
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value, district: '' })}
                  className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
                >
                  <option value="">Select state</option>
                  {states.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="ev-district" className="mb-1 block text-sm font-semibold">
                  District
                </label>
                <select
                  id="ev-district"
                  value={form.district}
                  disabled={!form.state}
                  onChange={(e) => setForm({ ...form, district: e.target.value })}
                  className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm disabled:opacity-50"
                >
                  <option value="">Select district</option>
                  {districts.map((d) => (
                    <option key={d._id} value={d._id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="ev-venue" className="mb-1 block text-sm font-semibold">
                  Venue Name
                </label>
                <input
                  id="ev-venue"
                  value={form.venueName}
                  onChange={(e) => setForm({ ...form, venueName: e.target.value })}
                  className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="ev-maps" className="mb-1 block text-sm font-semibold">
                  Google Maps URL
                </label>
                <input
                  id="ev-maps"
                  value={form.googleMapsUrl}
                  onChange={(e) => setForm({ ...form, googleMapsUrl: e.target.value })}
                  placeholder="https://maps.google.com/..."
                  className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="ev-address" className="mb-1 block text-sm font-semibold">
                Full Venue Address
              </label>
              <input
                id="ev-address"
                value={form.venueAddress}
                onChange={(e) => setForm({ ...form, venueAddress: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <input
                placeholder="Latitude (optional)"
                value={form.latitude}
                onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3.5 text-sm"
              />
              <input
                placeholder="Longitude (optional)"
                value={form.longitude}
                onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3.5 text-sm"
              />
              <input
                placeholder="Nearby Railway Station"
                value={form.nearbyRailwayStation}
                onChange={(e) => setForm({ ...form, nearbyRailwayStation: e.target.value })}
                className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3.5 text-sm"
              />
              <input
                placeholder="Nearby Bus Station"
                value={form.nearbyBusStation}
                onChange={(e) => setForm({ ...form, nearbyBusStation: e.target.value })}
                className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3.5 text-sm"
              />
            </div>

            <textarea
              rows={2}
              placeholder="Transport instructions, entry/exit gates, and parking notes..."
              value={form.transportInstructions}
              onChange={(e) => setForm({ ...form, transportInstructions: e.target.value })}
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] p-3 text-sm"
            />
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Programme Sessions</h2>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    schedules: [
                      ...form.schedules,
                      {
                        dayNumber: 1,
                        date: form.startIst ? form.startIst.slice(0, 10) : '2026-12-10',
                        startTime: '09:00',
                        endTime: '10:30',
                        title: '',
                        category: 'bayan',
                        speaker: '',
                        description: '',
                      },
                    ],
                  })
                }
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#064E3B] px-3.5 text-xs font-semibold text-white"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add Session</span>
              </button>
            </div>

            {form.schedules.length === 0 ? (
              <p className="text-sm text-[#475569]">No sessions added yet.</p>
            ) : (
              <div className="space-y-3">
                {form.schedules.map((s, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] p-3 sm:grid-cols-6"
                  >
                    <input
                      type="number"
                      min={1}
                      value={s.dayNumber}
                      onChange={(e) => {
                        const next = [...form.schedules];
                        next[idx] = { ...s, dayNumber: Number(e.target.value) || 1 };
                        setForm({ ...form, schedules: next });
                      }}
                      placeholder="Day"
                      className="min-h-[40px] rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs"
                    />
                    <input
                      type="date"
                      value={s.date}
                      onChange={(e) => {
                        const next = [...form.schedules];
                        next[idx] = { ...s, date: e.target.value };
                        setForm({ ...form, schedules: next });
                      }}
                      className="min-h-[40px] rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs"
                    />
                    <input
                      type="time"
                      value={s.startTime}
                      onChange={(e) => {
                        const next = [...form.schedules];
                        next[idx] = { ...s, startTime: e.target.value };
                        setForm({ ...form, schedules: next });
                      }}
                      className="min-h-[40px] rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs"
                    />
                    <input
                      type="time"
                      value={s.endTime}
                      onChange={(e) => {
                        const next = [...form.schedules];
                        next[idx] = { ...s, endTime: e.target.value };
                        setForm({ ...form, schedules: next });
                      }}
                      className="min-h-[40px] rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs"
                    />
                    <select
                      value={s.category}
                      onChange={(e) => {
                        const next = [...form.schedules];
                        next[idx] = {
                          ...s,
                          category: e.target.value as EventScheduleDTO['category'],
                        };
                        setForm({ ...form, schedules: next });
                      }}
                      className="min-h-[40px] rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs capitalize"
                    >
                      {SESSION_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          schedules: form.schedules.filter((_, i) => i !== idx),
                        })
                      }
                      aria-label="Remove session"
                      className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-red-200 bg-white text-[#DC2626]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <input
                      value={s.title}
                      onChange={(e) => {
                        const next = [...form.schedules];
                        next[idx] = { ...s, title: e.target.value };
                        setForm({ ...form, schedules: next });
                      }}
                      placeholder="Session title"
                      className="min-h-[40px] rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs sm:col-span-3"
                    />
                    <input
                      value={s.speaker || ''}
                      onChange={(e) => {
                        const next = [...form.schedules];
                        next[idx] = { ...s, speaker: e.target.value };
                        setForm({ ...form, schedules: next });
                      }}
                      placeholder="Speaker (optional)"
                      className="min-h-[40px] rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs sm:col-span-3"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {step === 4 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {form.facilities.map((fac, idx) => (
              <div
                key={fac.key}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] p-3.5 space-y-2"
              >
                <label className="flex items-center gap-2 text-sm font-semibold">
                  <input
                    type="checkbox"
                    checked={fac.available}
                    onChange={(e) => {
                      const next = [...form.facilities];
                      next[idx] = { ...fac, available: e.target.checked };
                      setForm({ ...form, facilities: next });
                    }}
                  />
                  <span>{fac.label}</span>
                </label>
                {fac.available && (
                  <input
                    value={fac.details || ''}
                    onChange={(e) => {
                      const next = [...form.facilities];
                      next[idx] = { ...fac, details: e.target.value };
                      setForm({ ...form, facilities: next });
                    }}
                    placeholder="Details for visitors..."
                    className="min-h-[40px] w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs"
                  />
                )}
              </div>
            ))}
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <div>
              <label htmlFor="ev-important" className="mb-1 block text-sm font-semibold">
                Important Instructions Banner
              </label>
              <textarea
                id="ev-important"
                rows={3}
                value={form.importantInstructions}
                onChange={(e) => setForm({ ...form, importantInstructions: e.target.value })}
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] p-3 text-sm"
              />
            </div>

            <div className="flex gap-2">
              <input
                value={form.newGuideline}
                onChange={(e) => setForm({ ...form, newGuideline: e.target.value })}
                placeholder="Add attendee guideline..."
                className="min-h-[44px] flex-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3.5 text-sm"
              />
              <button
                type="button"
                onClick={() => {
                  if (!form.newGuideline.trim()) return;
                  setForm({
                    ...form,
                    guidelines: [...form.guidelines, form.newGuideline.trim()],
                    newGuideline: '',
                  });
                }}
                className="min-h-[44px] rounded-xl bg-[#064E3B] px-4 text-sm font-semibold text-white"
              >
                Add
              </button>
            </div>
            <ul className="space-y-2">
              {form.guidelines.map((g, i) => (
                <li
                  key={i}
                  className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3.5 py-2 text-sm"
                >
                  <span>{g}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        guidelines: form.guidelines.filter((_, idx) => idx !== i),
                      })
                    }
                    className="text-xs font-semibold text-[#DC2626]"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Authorized Public Contacts</h2>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    contacts: [
                      ...form.contacts,
                      { name: '', roleCategory: 'General Desk', phone: '', isPublic: true },
                    ],
                  })
                }
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-[#064E3B] px-3 text-xs font-semibold text-white"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add Contact</span>
              </button>
            </div>
            {form.contacts.map((c, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] p-3 sm:grid-cols-4"
              >
                <input
                  value={c.name}
                  onChange={(e) => {
                    const next = [...form.contacts];
                    next[idx] = { ...c, name: e.target.value };
                    setForm({ ...form, contacts: next });
                  }}
                  placeholder="Contact Name"
                  className="min-h-[40px] rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs"
                />
                <input
                  value={c.roleCategory}
                  onChange={(e) => {
                    const next = [...form.contacts];
                    next[idx] = { ...c, roleCategory: e.target.value };
                    setForm({ ...form, contacts: next });
                  }}
                  placeholder="Category (e.g. Transport)"
                  className="min-h-[40px] rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs"
                />
                <input
                  value={c.phone || ''}
                  onChange={(e) => {
                    const next = [...form.contacts];
                    next[idx] = { ...c, phone: e.target.value };
                    setForm({ ...form, contacts: next });
                  }}
                  placeholder="Phone"
                  className="min-h-[40px] rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs"
                />
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-xs">
                    <input
                      type="checkbox"
                      checked={c.isPublic}
                      onChange={(e) => {
                        const next = [...form.contacts];
                        next[idx] = { ...c, isPublic: e.target.checked };
                        setForm({ ...form, contacts: next });
                      }}
                    />
                    <span>Public</span>
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        contacts: form.contacts.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-xs font-semibold text-[#DC2626]"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {step === 7 && (
          <div className="space-y-6">
            <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAF9] p-4 space-y-3">
              <div>
                <label htmlFor="ev-map-file" className="block text-sm font-bold text-[#064E3B]">
                  Upload Campus / Venue Layout Map (Image or PDF, max 20 MB)
                </label>
                <p className="mt-0.5 text-xs text-[#475569]">
                  Uploaded venue maps display automatically inside the Location and Downloads tabs on the public website.
                </p>
              </div>
              <input
                id="ev-map-file"
                type="file"
                disabled={uploadingTarget !== null}
                accept="image/jpeg,image/png,image/webp,image/avif,image/svg+xml,application/pdf"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void handleFileUpload(file, 'venue_map');
                }}
                className="text-sm"
              />
              {uploadingTarget === 'venue_map' && (
                <p className="text-xs font-semibold text-[#064E3B]">Uploading venue map...</p>
              )}
            </div>

            <div className="space-y-2">
              <label htmlFor="ev-poster-file" className="block text-sm font-semibold">
                Upload Event Poster (Optional)
              </label>
              <input
                id="ev-poster-file"
                type="file"
                disabled={uploadingTarget !== null}
                accept="image/jpeg,image/png,image/webp,image/avif,image/svg+xml"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void handleFileUpload(file, 'poster');
                }}
                className="text-sm"
              />
              {uploadingTarget === 'poster' && (
                <p className="text-xs font-semibold text-[#064E3B]">Uploading poster...</p>
              )}
              {form.posterUrl && (
                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] p-3">
                  <img
                    src={form.posterUrl}
                    alt="Attached poster preview"
                    className="h-16 w-24 rounded-lg border border-[#E2E8F0] object-cover bg-white"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-[#064E3B]">{form.posterUrl}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, posterUrl: '' }))}
                    className="min-h-[44px] rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 text-xs font-semibold text-[#B91C1C]"
                  >
                    Remove Poster
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label htmlFor="ev-doc-file" className="block text-sm font-semibold">
                Upload Additional Document (Programme PDF, Notice, or Route Map)
              </label>
              <input
                id="ev-doc-file"
                type="file"
                disabled={uploadingTarget !== null}
                accept="application/pdf,image/jpeg,image/png,image/webp,image/avif,image/svg+xml"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void handleFileUpload(file, 'document');
                }}
                className="text-sm"
              />
              {uploadingTarget === 'document' && (
                <p className="text-xs font-semibold text-[#064E3B]">Uploading document...</p>
              )}

              {form.documents.length > 0 && (
                <ul className="mt-3 space-y-2.5 text-xs">
                  {form.documents.map((d, i) => {
                    const isImg =
                      d.mimeType?.startsWith('image/') ||
                      /\.(jpe?g|png|webp|avif|svg)(\?|$)/i.test(d.url);
                    return (
                      <li
                        key={i}
                        className="flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] p-3 sm:flex-row sm:items-center"
                      >
                        {isImg && (
                          <img
                            src={d.url}
                            alt={d.title}
                            className="h-16 w-24 shrink-0 rounded-lg border border-[#E2E8F0] object-cover bg-white"
                          />
                        )}
                        <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
                          <input
                            value={d.title}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                documents: p.documents.map((item, idx) =>
                                  idx === i ? { ...item, title: e.target.value } : item,
                                ),
                              }))
                            }
                            aria-label={`Document ${i + 1} title`}
                            className="min-h-[44px] rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-semibold text-[#111827]"
                          />
                          <select
                            value={d.docType}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                documents: p.documents.map((item, idx) =>
                                  idx === i
                                    ? {
                                        ...item,
                                        docType: e.target.value as EventDocumentDTO['docType'],
                                      }
                                    : item,
                                ),
                              }))
                            }
                            aria-label={`Document ${i + 1} type`}
                            className="min-h-[44px] rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-semibold text-[#111827]"
                          >
                            <option value="venue_map">Venue / Campus Map</option>
                            <option value="route_map">Route Map</option>
                            <option value="programme_pdf">Programme PDF</option>
                            <option value="poster">Poster</option>
                            <option value="guidelines">Guidelines</option>
                            <option value="notice">Notice</option>
                            <option value="other">Other</option>
                          </select>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              documents: form.documents.filter((_, idx) => idx !== i),
                            })
                          }
                          className="min-h-[44px] shrink-0 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 text-xs font-semibold text-[#B91C1C]"
                        >
                          Remove
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        )}

        {step === 8 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="ev-slug" className="mb-1 block text-sm font-semibold">
                  URL Slug (auto-generated if empty)
                </label>
                <input
                  id="ev-slug"
                  value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="ev-prio" className="mb-1 block text-sm font-semibold">
                  Display Priority
                </label>
                <input
                  id="ev-prio"
                  type="number"
                  value={form.displayPriority}
                  onChange={(e) =>
                    setForm({ ...form, displayPriority: Number(e.target.value) || 0 })
                  }
                  className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
                />
              </div>
            </div>
            <input
              value={form.metaTitle}
              onChange={(e) => setForm({ ...form, metaTitle: e.target.value })}
              placeholder="SEO Meta Title"
              className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
            />
            <textarea
              rows={2}
              value={form.metaDescription}
              onChange={(e) => setForm({ ...form, metaDescription: e.target.value })}
              placeholder="SEO Meta Description"
              className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] p-3 text-sm"
            />
            <div className="grid grid-cols-1 gap-3 border-t border-[#E2E8F0] pt-4 sm:grid-cols-3">
              <input
                value={form.hiTitle}
                onChange={(e) => setForm({ ...form, hiTitle: e.target.value })}
                placeholder="Hindi Title (हिन्दी)"
                className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
              />
              <input
                value={form.guTitle}
                onChange={(e) => setForm({ ...form, guTitle: e.target.value })}
                placeholder="Gujarati Title (ગુજરાતી)"
                className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
              />
              <input
                dir="rtl"
                value={form.urTitle}
                onChange={(e) => setForm({ ...form, urTitle: e.target.value })}
                placeholder="Urdu Title (اردو)"
                className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
              />
            </div>
          </div>
        )}

        {step === 9 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-[#111827]">Preview & Publish</h2>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] p-4 text-sm space-y-1.5">
              <p><strong>Title:</strong> {form.title || '(Missing)'}</p>
              <p><strong>Venue:</strong> {form.venueName || '(Missing)'}, {form.venueAddress}</p>
              <p><strong>IST Schedule:</strong> {form.startIst} to {form.endIst}</p>
              <p><strong>Sessions:</strong> {form.schedules.length} | <strong>Contacts:</strong> {form.contacts.length}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={saveMutation.isPending}
                onClick={() => saveMutation.mutate('draft')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-5 text-sm font-semibold text-[#111827]"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>Save as Draft</span>
              </button>
              <button
                type="button"
                disabled={saveMutation.isPending}
                onClick={() => saveMutation.mutate('pending_approval')}
                className="inline-flex min-h-[44px] items-center rounded-xl border border-[#064E3B] bg-[#E8F5EC] px-5 text-sm font-semibold text-[#064E3B]"
              >
                Submit for Approval
              </button>
              <button
                type="button"
                disabled={saveMutation.isPending}
                onClick={() => saveMutation.mutate('published')}
                className="inline-flex min-h-[44px] items-center rounded-xl bg-[#064E3B] px-5 text-sm font-semibold text-white hover:bg-[#047857]"
              >
                {saveMutation.isPending ? 'Saving...' : 'Publish Now'}
              </button>
            </div>
          </div>
        )}

        {/* Wizard Stepper Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-4">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] px-4 text-sm font-semibold disabled:opacity-40"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Previous</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {isEdit && step < STEPS.length - 1 && (
              <button
                type="button"
                disabled={saveMutation.isPending}
                onClick={() =>
                  saveMutation.mutate(
                    existingQuery.data?.data?.publicationStatus === 'draft'
                      ? 'draft'
                      : existingQuery.data?.data?.publicationStatus === 'pending_approval'
                        ? 'pending_approval'
                        : 'published',
                  )
                }
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#064E3B] bg-[#E8F5EC] px-4 text-sm font-semibold text-[#064E3B] hover:bg-[#064E3B] hover:text-white disabled:opacity-60"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>{saveMutation.isPending ? 'Saving...' : 'Save Changes'}</span>
              </button>
            )}

            {step < STEPS.length - 1 && (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#064E3B] px-4 text-sm font-semibold text-white"
              >
                <span>Next</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
