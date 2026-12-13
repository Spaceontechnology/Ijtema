import type {
  AnnouncementDTO,
  ApiResponse,
  BlogPostDTO,
  DistrictDTO,
  EventCategoryDTO,
  HomepageSectionDTO,
  IjtemaEventDTO,
  PublicSettingsDTO,
  StateDTO,
} from '@ijtema/shared';

function resolveApiBase(): string {
  const configured =
    typeof import.meta !== 'undefined' ? import.meta.env?.VITE_API_BASE_URL : undefined;
  if (!configured) return '/api/v1';
  if (typeof window !== 'undefined') {
    const pageHost = window.location.hostname;
    const isPageLocal = pageHost === 'localhost' || pageHost === '127.0.0.1';
    const pointsToLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(configured);
    if (!isPageLocal && pointsToLocalhost) {
      return '/api/v1';
    }
  }
  return configured;
}

const API_BASE = resolveApiBase();

async function fetchJson<T>(path: string, init?: RequestInit): Promise<ApiResponse<T>> {
  const url = `${API_BASE}${path}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const raw = await res.text();
  let body: (ApiResponse<T> & { message?: string }) | null = null;
  if (raw) {
    try {
      body = JSON.parse(raw) as ApiResponse<T> & { message?: string };
    } catch {
      body = null;
    }
  }
  if (!body) {
    throw new Error(
      `API returned a non-JSON response (HTTP ${res.status}). Ensure /api/v1 reaches the backend server.`,
    );
  }
  if (!res.ok) {
    throw new Error(body?.message || 'Request failed');
  }
  return body as ApiResponse<T>;
}

export interface HomePayload {
  settings: PublicSettingsDTO | null;
  sections: HomepageSectionDTO[];
  announcements: AnnouncementDTO[];
  ongoingEvents: IjtemaEventDTO[];
  upcomingEvents: IjtemaEventDTO[];
  states: StateDTO[];
  categories: EventCategoryDTO[];
  blogs?: BlogPostDTO[];
  menus: {
    header?: { items: Array<{ label: string; href: string; isVisible: boolean }> };
    footer_quick?: { items: Array<{ label: string; href: string; isVisible: boolean }> };
    footer_legal?: { items: Array<{ label: string; href: string; isVisible: boolean }> };
  };
}

export const publicApi = {
  getHome: () => fetchJson<HomePayload>('/home'),
  getEvents: (params: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    });
    return fetchJson<IjtemaEventDTO[]>(`/events?${qs.toString()}`);
  },
  getEventBySlug: (slug: string) =>
    fetchJson<IjtemaEventDTO & { announcements?: AnnouncementDTO[] }>(`/events/${slug}`),
  getStates: () => fetchJson<StateDTO[]>('/states'),
  getStateBySlug: (slug: string) =>
    fetchJson<{ state: StateDTO; districts: DistrictDTO[]; events: IjtemaEventDTO[] }>(
      `/states/${slug}`,
    ),
  getStateDistricts: (stateSlugOrId: string) =>
    fetchJson<DistrictDTO[]>(`/states/${stateSlugOrId}/districts`),
  getDistricts: () => fetchJson<DistrictDTO[]>('/districts'),
  getDistrictEvents: (slug: string) =>
    fetchJson<{ district: DistrictDTO; events: IjtemaEventDTO[] }>(
      `/districts/${slug}/events`,
    ),
  getCategories: () => fetchJson<EventCategoryDTO[]>('/categories'),
  getCalendar: (year: number, month: number) =>
    fetchJson<{ year: number; month: number; events: IjtemaEventDTO[] }>(
      `/calendar?year=${year}&month=${month}`,
    ),
  getAnnouncements: (params?: { type?: string; state?: string }) => {
    const qs = new URLSearchParams();
    if (params?.type) qs.set('type', params.type);
    if (params?.state) qs.set('state', params.state);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return fetchJson<AnnouncementDTO[]>(`/announcements${suffix}`);
  },
  getGallery: () =>
    fetchJson<{
      mediaItems: Array<{ _id: string; title: string; url: string; altText: string; kind: string }>;
      eventGalleries: Array<{
        _id: string;
        title: string;
        slug: string;
        galleryImages: Array<{ url: string; alt: string; caption?: string }>;
      }>;
    }>('/gallery'),
  getPageBySlug: (slug: string) =>
    fetchJson<{
      _id: string;
      title: string;
      slug: string;
      summary?: string;
      content: string;
      seo?: { metaTitle?: string; metaDescription?: string };
      translations?: Record<string, { title?: string; summary?: string; content?: string }>;
    }>(`/pages/${slug}`),
  getFaqs: () =>
    fetchJson<
      Array<{
        _id: string;
        question: string;
        answer: string;
        category: string;
      }>
    >('/faqs'),
  getBlogs: (params?: { category?: string; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.category) qs.set('category', params.category);
    if (params?.q) qs.set('q', params.q);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return fetchJson<BlogPostDTO[]>(`/blogs${suffix}`);
  },
  getBlogBySlug: (slug: string) => fetchJson<BlogPostDTO>(`/blogs/${slug}`),
  submitContact: (payload: {
    name: string;
    email: string;
    phone?: string;
    state?: string;
    subject: string;
    message: string;
    eventId?: string;
  }) =>
    fetchJson<{ _id: string }>('/contact', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  submitVolunteer: (payload: {
    name: string;
    email: string;
    phone: string;
    scopeType: 'state' | 'district';
    stateId: string;
    districtId?: string;
    city?: string;
    experienceNote?: string;
    voluntaryAcknowledged: boolean;
  }) =>
    fetchJson<{ _id: string; status: string }>('/volunteers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  trackVisit: (payload: { visitorId: string; path: string; isPageView: boolean }) =>
    fetchJson<{ tracked: boolean }>('/analytics/visit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
