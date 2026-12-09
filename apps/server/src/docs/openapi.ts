export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Ijtema India REST API',
    version: '1.0.0',
    description:
      'Versioned REST API for the All India Ijtema Information Portal (public discovery, authentication, and RBAC-protected admin operations). All event timestamps are stored in UTC and evaluated in Asia/Kolkata (IST).',
  },
  servers: [{ url: '/api/v1', description: 'API v1' }],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
  },
  paths: {
    '/health': {
      get: { summary: 'API health check', responses: { '200': { description: 'Healthy' } } },
    },
    '/home': {
      get: { summary: 'Homepage payload (sections, announcements, ongoing, upcoming, states)', responses: { '200': { description: 'OK' } } },
    },
    '/events': {
      get: {
        summary: 'Search and filter published Ijtema events',
        parameters: [
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'state', in: 'query', schema: { type: 'string' } },
          { name: 'district', in: 'query', schema: { type: 'string' } },
          { name: 'status', in: 'query', schema: { type: 'string' } },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { '200': { description: 'Paginated events list' } },
      },
    },
    '/events/ongoing': { get: { summary: 'List ongoing events', responses: { '200': { description: 'OK' } } } },
    '/events/upcoming': { get: { summary: 'List upcoming events', responses: { '200': { description: 'OK' } } } },
    '/events/completed': { get: { summary: 'List completed events', responses: { '200': { description: 'OK' } } } },
    '/events/{slug}': {
      get: {
        summary: 'Get event details by slug',
        parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'OK' }, '404': { description: 'Not found' } },
      },
    },
    '/states': { get: { summary: 'List Indian states & UTs with event counts', responses: { '200': { description: 'OK' } } } },
    '/states/{slug}/districts': { get: { summary: 'List districts in a state', responses: { '200': { description: 'OK' } } } },
    '/districts/{slug}/events': { get: { summary: 'List events in a district', responses: { '200': { description: 'OK' } } } },
    '/calendar': { get: { summary: 'Monthly Ijtema calendar in IST', responses: { '200': { description: 'OK' } } } },
    '/announcements': { get: { summary: 'List active announcements', responses: { '200': { description: 'OK' } } } },
    '/pages/{slug}': { get: { summary: 'Get published CMS page by slug', responses: { '200': { description: 'OK' } } } },
    '/faqs': { get: { summary: 'List published FAQs', responses: { '200': { description: 'OK' } } } },
    '/settings/public': { get: { summary: 'Get public site settings', responses: { '200': { description: 'OK' } } } },
    '/contact': { post: { summary: 'Submit contact enquiry', responses: { '201': { description: 'Created' } } } },
    '/auth/login': { post: { summary: 'Sign in with email & password', responses: { '200': { description: 'Authenticated' } } } },
    '/auth/refresh': { post: { summary: 'Rotate refresh token & issue new access token', responses: { '200': { description: 'Refreshed' } } } },
    '/auth/logout': { post: { summary: 'Revoke refresh session', responses: { '200': { description: 'Logged out' } } } },
    '/auth/me': { get: { summary: 'Get authenticated admin profile', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } } },
    '/admin/dashboard': { get: { summary: 'Admin dashboard metrics & activity', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } } },
    '/admin/events': {
      get: { summary: 'List scoped admin events', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } },
      post: { summary: 'Create Ijtema event', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Created' } } },
    },
  },
};
