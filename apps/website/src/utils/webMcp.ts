import { publicApi } from '../services/api';

interface WebMcpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute: (args: Record<string, unknown>) => Promise<unknown>;
}

interface ModelContextContainer {
  registerTool?: (tool: WebMcpToolDefinition) => void;
}

declare global {
  interface Navigator {
    modelContext?: ModelContextContainer;
  }
}

let webMcpRegistered = false;

export function registerWebMcpTools(): void {
  if (typeof window === 'undefined' || webMcpRegistered) return;
  const ctx = window.navigator?.modelContext;
  if (!ctx || typeof ctx.registerTool !== 'function') return;

  webMcpRegistered = true;

  const tools: WebMcpToolDefinition[] = [
    {
      name: 'search_ijtema',
      description:
        'Search published Tablighi Jamaat Ijtema gatherings across India by keyword, state slug, district slug, or lifecycle status.',
      inputSchema: {
        type: 'object',
        properties: {
          q: { type: 'string', description: 'City, venue, or gathering title query' },
          state: { type: 'string', description: 'State slug (e.g. gujarat, maharashtra, rajasthan)' },
          status: {
            type: 'string',
            enum: ['ongoing', 'upcoming', 'completed'],
            description: 'Filter by event status',
          },
          limit: { type: 'number', description: 'Maximum results to return (default 10)' },
        },
      },
      execute: async (args) => {
        const res = await publicApi.getEvents({
          q: typeof args.q === 'string' ? args.q : undefined,
          state: typeof args.state === 'string' ? args.state : undefined,
          status: typeof args.status === 'string' ? args.status : undefined,
          limit: typeof args.limit === 'number' ? args.limit : 10,
        });
        return {
          total: res.meta?.total ?? res.data.length,
          events: res.data.map((ev) => ({
            title: ev.title,
            slug: ev.slug,
            status: ev.computedStatus.lifecycleStatus,
            venueName: ev.venueName,
            venueAddress: ev.venueAddress,
            startDateTime: ev.startDateTime,
            endDateTime: ev.endDateTime,
            url: `${window.location.origin}/ijtema/${typeof ev.state === 'object' ? ev.state.slug : 'india'}/${typeof ev.district === 'object' ? ev.district.slug : 'district'}/${ev.slug}`,
          })),
        };
      },
    },
    {
      name: 'list_states_ijtema',
      description:
        'List Indian states and union territories with current ongoing and upcoming Tablighi Jamaat Ijtema event counts.',
      inputSchema: {
        type: 'object',
        properties: {},
      },
      execute: async () => {
        const res = await publicApi.getStates();
        return res.data.map((st) => ({
          name: st.name,
          slug: st.slug,
          code: st.code,
          upcomingCount: st.upcomingCount ?? 0,
          ongoingCount: st.ongoingCount ?? 0,
          url: `${window.location.origin}/states/${st.slug}`,
        }));
      },
    },
    {
      name: 'get_ijtema_schedule',
      description:
        'Get detailed IST programme schedule, venue directions, facilities, and organizer contacts for a Tablighi Jamaat Ijtema event by slug.',
      inputSchema: {
        type: 'object',
        required: ['slug'],
        properties: {
          slug: { type: 'string', description: 'Event URL slug' },
        },
      },
      execute: async (args) => {
        const slug = String(args.slug || '').trim();
        if (!slug) throw new Error('Event slug is required');
        const res = await publicApi.getEventBySlug(slug);
        return res.data;
      },
    },
    {
      name: 'get_ijtema_announcements',
      description:
        'Fetch official announcements, venue updates, timing changes, and transport notices for Ijtema gatherings.',
      inputSchema: {
        type: 'object',
        properties: {},
      },
      execute: async () => {
        const res = await publicApi.getAnnouncements();
        return res.data;
      },
    },
  ];

  for (const tool of tools) {
    try {
      ctx.registerTool(tool);
    } catch {
      // Ignore duplicate registration across hot reloads
    }
  }
}
