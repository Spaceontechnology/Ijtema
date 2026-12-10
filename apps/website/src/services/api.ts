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

const API_BASE =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) ||
  '/api/v1';

async function fetchJson<T>(path: string, init?: RequestInit): Promise<ApiResponse<T>> {
  const url = `${API_BASE}${path}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const body = await res.json();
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
};
