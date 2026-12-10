import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Plus, Trash2, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  ANNOUNCEMENT_TYPES,
  type AnnouncementDTO,
  type BlogPostDTO,
  type HomepageSectionDTO,
  type IjtemaEventDTO,
  type StateDTO,
} from '@ijtema/shared';
import { apiRequest } from '../services/adminApi';
import { useToastStore } from '../stores/useToastStore';
import { TableSkeleton } from '../components/AdminUI';

export function AnnouncementsAdminPage() {
  const qc = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);
  const [title, setTitle] = useState('');
  const [type, setType] = useState<(typeof ANNOUNCEMENT_TYPES)[number]>('general');
  const [content, setContent] = useState('');
  const [eventId, setEventId] = useState('');
  const [stateId, setStateId] = useState('');
  const [isUrgent, setIsUrgent] = useState(false);

  const listQuery = useQuery({
    queryKey: ['admin-announcements'],
    queryFn: () => apiRequest<AnnouncementDTO[]>('/admin/announcements'),
  });
  const eventsQuery = useQuery({
    queryKey: ['admin-events-mini'],
    queryFn: () => apiRequest<IjtemaEventDTO[]>('/admin/events?limit=50'),
  });
  const statesQuery = useQuery({
    queryKey: ['admin-states'],
    queryFn: () => apiRequest<StateDTO[]>('/admin/states'),
  });

  const createMut = useMutation({
    mutationFn: () =>
      apiRequest('/admin/announcements', {
        method: 'POST',
        body: JSON.stringify({
          title,
          type,
          content,
          event: eventId || null,
          state: stateId || null,
          isUrgent,
          isPublished: true,
        }),
      }),
    onSuccess: () => {
      setTitle('');
      setContent('');
      setIsUrgent(false);
      pushToast({ title: 'Announcement published', variant: 'success' });
      void qc.invalidateQueries({ queryKey: ['admin-announcements'] });
    },
    onError: (err) => pushToast({ title: 'Error', description: (err as Error).message, variant: 'error' }),
  });

  const togglePublish = useMutation({
    mutationFn: (a: AnnouncementDTO) =>
      apiRequest(`/admin/announcements/${a._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isPublished: !a.isPublished }),
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin-announcements'] }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => apiRequest(`/admin/announcements/${id}`, { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin-announcements'] }),
  });

  if (listQuery.isLoading) return <TableSkeleton />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Announcements</h1>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          createMut.mutate();
        }}
        className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-5"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Announcement title"
            required
            className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm sm:col-span-2"
          />
          <select
            value={type}
            onChange={(e) => setType(e.target.value as (typeof ANNOUNCEMENT_TYPES)[number])}
            className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm capitalize"
          >
            {ANNOUNCEMENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t.replace('_', ' ')}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <select
            value={eventId}
            onChange={(e) => setEventId(e.target.value)}
            className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
          >
            <option value="">All Events (General Portal Notice)</option>
            {(eventsQuery.data?.data ?? []).map((ev) => (
              <option key={ev._id} value={ev._id}>
                {ev.title}
              </option>
            ))}
          </select>
          <select
            value={stateId}
            onChange={(e) => setStateId(e.target.value)}
            className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
          >
            <option value="">All States</option>
            {(statesQuery.data?.data ?? []).map((st) => (
              <option key={st._id} value={st._id}>
                {st.name}
              </option>
            ))}
          </select>
        </div>

        <textarea
          rows={3}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Announcement details..."
          required
          className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] p-3 text-sm"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={isUrgent}
              onChange={(e) => setIsUrgent(e.target.checked)}
            />
            <span>Mark as Urgent Banner</span>
          </label>
          <button
            type="submit"
            className="min-h-[44px] rounded-xl bg-[#064E3B] px-5 text-sm font-semibold text-white"
          >
            Publish Announcement
          </button>
        </div>
      </form>

      <div className="space-y-3">
        {(listQuery.data?.data ?? []).map((a) => (
          <div
            key={a._id}
            className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-4"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-[#E8F5EC] px-2 py-0.5 text-xs font-semibold text-[#064E3B] capitalize">
                  {a.type.replace('_', ' ')}
                </span>
                {a.isUrgent && (
                  <span className="rounded-md bg-red-50 px-2 py-0.5 text-xs font-semibold text-[#DC2626]">
                    Urgent
                  </span>
                )}
              </div>
              <h2 className="text-base font-bold">{a.title}</h2>
              <p className="text-sm text-[#475569]">{a.content}</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => togglePublish.mutate(a)}
                className="min-h-[38px] rounded-lg border border-[#E2E8F0] px-3 text-xs font-semibold"
              >
                {a.isPublished ? 'Unpublish' : 'Publish'}
              </button>
              <button
                type="button"
                aria-label={`Delete ${a.title}`}
                onClick={() => deleteMut.mutate(a._id)}
                className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-red-200 text-[#DC2626]"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MediaAdminPage({ filterKind }: { filterKind?: 'document' }) {
  const qc = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);
  const [title, setTitle] = useState('');
  const [altText, setAltText] = useState('');
  const [externalUrl, setExternalUrl] = useState('');

  const query = useQuery({
    queryKey: ['admin-media'],
    queryFn: () =>
      apiRequest<
        Array<{
          _id: string;
          title: string;
          url: string;
          altText: string;
          kind: string;
          mimeType: string;
        }>
      >('/admin/media'),
  });

  const uploadFile = async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('title', title || file.name);
    fd.append('altText', altText || title || file.name);
    fd.append('kind', filterKind || (file.type.startsWith('image/') ? 'image' : 'document'));
    try {
      await apiRequest('/admin/media', { method: 'POST', body: fd });
      setTitle('');
      setAltText('');
      pushToast({ title: 'Media uploaded', variant: 'success' });
      void qc.invalidateQueries({ queryKey: ['admin-media'] });
    } catch (err) {
      pushToast({ title: 'Upload failed', description: (err as Error).message, variant: 'error' });
    }
  };

  const addLinkMut = useMutation({
    mutationFn: () =>
      apiRequest('/admin/media', {
        method: 'POST',
        body: JSON.stringify({
          title,
          altText: altText || title,
          url: externalUrl,
          kind: 'video_link',
        }),
      }),
    onSuccess: () => {
      setTitle('');
      setAltText('');
      setExternalUrl('');
      pushToast({ title: 'External link added', variant: 'success' });
      void qc.invalidateQueries({ queryKey: ['admin-media'] });
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => apiRequest(`/admin/media/${id}`, { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin-media'] }),
  });

  if (query.isLoading) return <TableSkeleton />;

  const items = (query.data?.data ?? []).filter(
    (m) => !filterKind || m.kind === filterKind,
  );

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">
        {filterKind === 'document' ? 'Documents & Downloads' : 'Gallery & Media Library'}
      </h1>

      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:grid-cols-2">
        <div className="space-y-3">
          <h2 className="text-sm font-bold">Upload Image or PDF</h2>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title"
            className="min-h-[40px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
          />
          <input
            value={altText}
            onChange={(e) => setAltText(e.target.value)}
            placeholder="Accessible alt text"
            className="min-h-[40px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
          />
          <label className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#064E3B] px-4 text-sm font-semibold text-white">
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Choose File to Upload</span>
            <input
              type="file"
              className="hidden"
              accept="image/*,application/pdf"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void uploadFile(f);
              }}
            />
          </label>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            addLinkMut.mutate();
          }}
          className="space-y-3 border-t border-[#E2E8F0] pt-4 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0"
        >
          <h2 className="text-sm font-bold">Or Add External Media / Video URL</h2>
          <input
            value={externalUrl}
            onChange={(e) => setExternalUrl(e.target.value)}
            placeholder="https://..."
            required
            className="min-h-[40px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
          />
          <button
            type="submit"
            className="min-h-[44px] rounded-xl border border-[#064E3B] px-4 text-sm font-semibold text-[#064E3B]"
          >
            Save External Media
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <div key={item._id} className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-2">
            <p className="font-semibold text-[#111827]">{item.title}</p>
            <p className="truncate text-xs text-[#475569]">{item.url}</p>
            <div className="flex items-center justify-between pt-2">
              <span className="rounded-md bg-[#E8F5EC] px-2 py-0.5 text-xs font-semibold text-[#064E3B]">
                {item.kind}
              </span>
              <button
                type="button"
                onClick={() => deleteMut.mutate(item._id)}
                className="text-xs font-semibold text-[#DC2626]"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PagesAdminPage() {
  const qc = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);
  const [editing, setEditing] = useState<{
    _id?: string;
    title: string;
    slug: string;
    summary: string;
    content: string;
    isPublished: boolean;
  } | null>(null);

  const query = useQuery({
    queryKey: ['admin-pages'],
    queryFn: () =>
      apiRequest<
        Array<{
          _id: string;
          title: string;
          slug: string;
          summary?: string;
          content: string;
          isPublished: boolean;
          isSystem: boolean;
        }>
      >('/admin/pages'),
  });

  const saveMut = useMutation({
    mutationFn: () => {
      if (!editing) throw new Error('No page selected');
      return editing._id
        ? apiRequest(`/admin/pages/${editing._id}`, {
            method: 'PATCH',
            body: JSON.stringify(editing),
          })
        : apiRequest('/admin/pages', {
            method: 'POST',
            body: JSON.stringify(editing),
          });
    },
    onSuccess: () => {
      setEditing(null);
      pushToast({ title: 'Page saved', variant: 'success' });
      void qc.invalidateQueries({ queryKey: ['admin-pages'] });
    },
  });

  if (query.isLoading) return <TableSkeleton />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">CMS Pages</h1>
        <button
          type="button"
          onClick={() =>
            setEditing({ title: '', slug: '', summary: '', content: '', isPublished: true })
          }
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#064E3B] px-4 text-sm font-semibold text-white"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>New Page</span>
        </button>
      </div>

      {editing && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMut.mutate();
          }}
          className="space-y-3 rounded-2xl border border-[#064E3B] bg-white p-5"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              value={editing.title}
              onChange={(e) => setEditing({ ...editing, title: e.target.value })}
              placeholder="Page title"
              required
              className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
            />
            <input
              value={editing.slug}
              onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
              placeholder="url-slug"
              className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
            />
          </div>
          <input
            value={editing.summary}
            onChange={(e) => setEditing({ ...editing, summary: e.target.value })}
            placeholder="Short summary"
            className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
          />
          <textarea
            rows={6}
            value={editing.content}
            onChange={(e) => setEditing({ ...editing, content: e.target.value })}
            placeholder="Page body content..."
            required
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] p-3 text-sm"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-[#064E3B] px-5 text-sm font-semibold text-white"
            >
              Save Page
            </button>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="min-h-[44px] rounded-xl border border-[#E2E8F0] px-4 text-sm font-semibold"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="space-y-2.5">
        {(query.data?.data ?? []).map((pg) => (
          <div
            key={pg._id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4"
          >
            <div>
              <p className="font-semibold text-[#111827]">{pg.title}</p>
              <p className="text-xs text-[#475569]">/pages/{pg.slug}</p>
            </div>
            <button
              type="button"
              onClick={() =>
                setEditing({
                  _id: pg._id,
                  title: pg.title,
                  slug: pg.slug,
                  summary: pg.summary ?? '',
                  content: pg.content,
                  isPublished: pg.isPublished,
                })
              }
              className="min-h-[40px] rounded-xl border border-[#E2E8F0] px-4 text-xs font-semibold hover:border-[#064E3B]"
            >
              Edit Content
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function HomepageBuilderPage() {
  const qc = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);
  const [sections, setSections] = useState<HomepageSectionDTO[]>([]);

  const query = useQuery({
    queryKey: ['admin-homepage-sections'],
    queryFn: () => apiRequest<HomepageSectionDTO[]>('/admin/homepage-sections'),
  });

  useEffect(() => {
    if (query.data?.data) setSections(query.data.data);
  }, [query.data]);

  const saveMut = useMutation({
    mutationFn: () =>
      apiRequest('/admin/homepage-sections', {
        method: 'PUT',
        body: JSON.stringify({ sections }),
      }),
    onSuccess: () => {
      pushToast({ title: 'Homepage layout updated', variant: 'success' });
      void qc.invalidateQueries({ queryKey: ['admin-homepage-sections'] });
    },
  });

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= sections.length) return;
    const copy = [...sections];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    setSections(copy.map((s, i) => ({ ...s, order: i + 1 })));
  };

  if (query.isLoading) return <TableSkeleton />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Homepage Builder</h1>
          <p className="text-sm text-[#475569]">
            Edit section headings, subtitles, visibility, and display order.
          </p>
        </div>
        <button
          type="button"
          onClick={() => saveMut.mutate()}
          className="min-h-[44px] rounded-xl bg-[#064E3B] px-5 text-sm font-semibold text-white"
        >
          Save Homepage Configuration
        </button>
      </div>

      <div className="space-y-3">
        {sections.map((sec, idx) => (
          <div
            key={sec._id}
            className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-md bg-[#E8F5EC] px-2.5 py-0.5 text-xs font-bold uppercase text-[#064E3B]">
                {sec.key}
              </span>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={sec.isVisible}
                    onChange={(e) => {
                      const next = [...sections];
                      next[idx] = { ...sec, isVisible: e.target.checked };
                      setSections(next);
                    }}
                  />
                  <span>Visible</span>
                </label>
                <button
                  type="button"
                  aria-label={`Move ${sec.key} up`}
                  onClick={() => move(idx, -1)}
                  className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[#E2E8F0]"
                >
                  <ArrowUp className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`Move ${sec.key} down`}
                  onClick={() => move(idx, 1)}
                  className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[#E2E8F0]"
                >
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                value={sec.title}
                onChange={(e) => {
                  const next = [...sections];
                  next[idx] = { ...sec, title: e.target.value };
                  setSections(next);
                }}
                className="min-h-[40px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm font-semibold"
              />
              <input
                value={sec.subtitle ?? ''}
                onChange={(e) => {
                  const next = [...sections];
                  next[idx] = { ...sec, subtitle: e.target.value };
                  setSections(next);
                }}
                placeholder="Subtitle"
                className="min-h-[40px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MenusAdminPage() {
  const qc = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);

  const query = useQuery({
    queryKey: ['admin-menus'],
    queryFn: () =>
      apiRequest<
        Array<{
          _id: string;
          name: string;
          location: string;
          items: Array<{ label: string; href: string; order: number; isVisible: boolean }>;
        }>
      >('/admin/menus'),
  });

  const saveMut = useMutation({
    mutationFn: (menu: {
      location: string;
      name: string;
      items: Array<{ label: string; href: string; order: number; isVisible: boolean }>;
    }) =>
      apiRequest(`/admin/menus/${menu.location}`, {
        method: 'PUT',
        body: JSON.stringify(menu),
      }),
    onSuccess: () => {
      pushToast({ title: 'Menu updated', variant: 'success' });
      void qc.invalidateQueries({ queryKey: ['admin-menus'] });
    },
  });

  if (query.isLoading) return <TableSkeleton />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Navigation Menus</h1>
      {(query.data?.data ?? []).map((menu) => (
        <div key={menu.location} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">{menu.name}</h2>
            <button
              type="button"
              onClick={() => saveMut.mutate(menu)}
              className="min-h-[38px] rounded-xl bg-[#064E3B] px-4 text-xs font-semibold text-white"
            >
              Save Menu
            </button>
          </div>
          <ul className="space-y-2 text-sm">
            {menu.items.map((it, idx) => (
              <li
                key={idx}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 py-2"
              >
                <span className="font-semibold">{it.label}</span>
                <span className="text-xs text-[#475569]">{it.href}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function FaqsAdminPage() {
  const qc = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');

  const query = useQuery({
    queryKey: ['admin-faqs'],
    queryFn: () =>
      apiRequest<Array<{ _id: string; question: string; answer: string; category: string }>>(
        '/admin/faqs',
      ),
  });

  const createMut = useMutation({
    mutationFn: () =>
      apiRequest('/admin/faqs', {
        method: 'POST',
        body: JSON.stringify({ question, answer, category: 'General', isPublished: true }),
      }),
    onSuccess: () => {
      setQuestion('');
      setAnswer('');
      pushToast({ title: 'FAQ added', variant: 'success' });
      void qc.invalidateQueries({ queryKey: ['admin-faqs'] });
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => apiRequest(`/admin/faqs/${id}`, { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin-faqs'] }),
  });

  if (query.isLoading) return <TableSkeleton />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">FAQs</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          createMut.mutate();
        }}
        className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-5"
      >
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Question"
          required
          className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
        />
        <textarea
          rows={3}
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder="Answer"
          required
          className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] p-3 text-sm"
        />
        <button
          type="submit"
          className="min-h-[44px] rounded-xl bg-[#064E3B] px-5 text-sm font-semibold text-white"
        >
          Add FAQ
        </button>
      </form>

      <div className="space-y-3">
        {(query.data?.data ?? []).map((f) => (
          <div key={f._id} className="flex items-start justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4">
            <div>
              <p className="font-semibold text-[#111827]">{f.question}</p>
              <p className="mt-1 text-sm text-[#475569]">{f.answer}</p>
            </div>
            <button
              type="button"
              onClick={() => deleteMut.mutate(f._id)}
              className="text-xs font-semibold text-[#DC2626]"
            >
              Delete
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

interface BlogDraft {
  _id?: string;
  title: string;
  slug: string;
  category: string;
  authorName: string;
  excerpt: string;
  content: string;
  coverImageUrl: string;
  isFeatured: boolean;
  isPublished: boolean;
}

const EMPTY_BLOG_DRAFT: BlogDraft = {
  title: '',
  slug: '',
  category: 'Travel Guidance',
  authorName: 'Ijtema India Desk',
  excerpt: '',
  content: '',
  coverImageUrl: '/images/card-ijtema.webp',
  isFeatured: false,
  isPublished: true,
};

export function BlogsAdminPage() {
  const qc = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);
  const [editing, setEditing] = useState<BlogDraft | null>(null);

  const query = useQuery({
    queryKey: ['admin-blogs'],
    queryFn: () => apiRequest<BlogPostDTO[]>('/admin/blogs'),
  });

  const saveMut = useMutation({
    mutationFn: () => {
      if (!editing) throw new Error('No blog post selected');
      return editing._id
        ? apiRequest(`/admin/blogs/${editing._id}`, {
            method: 'PATCH',
            body: JSON.stringify(editing),
          })
        : apiRequest('/admin/blogs', {
            method: 'POST',
            body: JSON.stringify(editing),
          });
    },
    onSuccess: () => {
      setEditing(null);
      pushToast({ title: 'Blog article saved', variant: 'success' });
      void qc.invalidateQueries({ queryKey: ['admin-blogs'] });
    },
    onError: (err) => {
      pushToast({ title: 'Could not save blog article', description: err.message, variant: 'error' });
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => apiRequest(`/admin/blogs/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      pushToast({ title: 'Blog article deleted', variant: 'success' });
      void qc.invalidateQueries({ queryKey: ['admin-blogs'] });
    },
  });

  if (query.isLoading) return <TableSkeleton />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Blog Articles</h1>
        <button
          type="button"
          onClick={() => setEditing({ ...EMPTY_BLOG_DRAFT })}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#064E3B] px-4 text-sm font-semibold text-white"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>New Article</span>
        </button>
      </div>

      {editing && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMut.mutate();
          }}
          className="space-y-3 rounded-2xl border border-[#064E3B] bg-white p-5"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              value={editing.title}
              onChange={(e) => setEditing({ ...editing, title: e.target.value })}
              placeholder="Article title"
              required
              className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
            />
            <input
              value={editing.slug}
              onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
              placeholder="url-slug (auto if empty)"
              className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
            />
            <input
              value={editing.category}
              onChange={(e) => setEditing({ ...editing, category: e.target.value })}
              placeholder="Category (e.g. Travel Guidance)"
              required
              className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
            />
            <input
              value={editing.authorName}
              onChange={(e) => setEditing({ ...editing, authorName: e.target.value })}
              placeholder="Author name"
              required
              className="min-h-[44px] rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
            />
          </div>

          <input
            value={editing.coverImageUrl}
            onChange={(e) => setEditing({ ...editing, coverImageUrl: e.target.value })}
            placeholder="Cover image path or URL (/images/card-ijtema.webp)"
            className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
          />

          <input
            value={editing.excerpt}
            onChange={(e) => setEditing({ ...editing, excerpt: e.target.value })}
            placeholder="Short excerpt (at least 10 characters)"
            required
            className="min-h-[44px] w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] px-3 text-sm"
          />

          <textarea
            rows={6}
            value={editing.content}
            onChange={(e) => setEditing({ ...editing, content: e.target.value })}
            placeholder="Article content..."
            required
            className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAF9] p-3 text-sm"
          />

          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={editing.isPublished}
                onChange={(e) => setEditing({ ...editing, isPublished: e.target.checked })}
              />
              <span>Published</span>
            </label>
            <label className="inline-flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={editing.isFeatured}
                onChange={(e) => setEditing({ ...editing, isFeatured: e.target.checked })}
              />
              <span>Featured on Homepage</span>
            </label>
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saveMut.isPending}
              className="min-h-[44px] rounded-xl bg-[#064E3B] px-5 text-sm font-semibold text-white"
            >
              Save Article
            </button>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="min-h-[44px] rounded-xl border border-[#E2E8F0] px-4 text-sm font-semibold"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {(query.data?.data ?? []).map((post) => (
          <div
            key={post._id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4"
          >
            <div className="min-w-0">
              <p className="font-semibold text-[#111827]">{post.title}</p>
              <p className="mt-0.5 text-xs text-[#475569]">
                {post.category} · By {post.authorName} · /blog/{post.slug} ·{' '}
                {post.isPublished ? 'Published' : 'Draft'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setEditing({
                    _id: post._id,
                    title: post.title,
                    slug: post.slug,
                    category: post.category,
                    authorName: post.authorName,
                    excerpt: post.excerpt,
                    content: post.content,
                    coverImageUrl: post.coverImageUrl || '/images/card-ijtema.webp',
                    isFeatured: post.isFeatured,
                    isPublished: post.isPublished,
                  })
                }
                className="min-h-[40px] rounded-xl border border-[#E2E8F0] px-3.5 text-xs font-semibold hover:border-[#064E3B]"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => deleteMut.mutate(post._id)}
                className="min-h-[40px] px-2 text-xs font-semibold text-[#DC2626]"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
