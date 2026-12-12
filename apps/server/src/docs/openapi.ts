const bearerSecurity = [{ bearerAuth: [] }];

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
      get: {
        summary: 'API & MongoDB readiness health check',
        responses: { '200': { description: 'Healthy' }, '503': { description: 'Database disconnected' } },
      },
    },
    '/home': {
      get: {
        summary: 'Homepage payload (sections, announcements, ongoing, upcoming, states, blogs, menus, settings)',
        responses: { '200': { description: 'OK' } },
      },
    },
    '/events': {
      get: {
        summary: 'Search and filter published Ijtema events',
        parameters: [
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'state', in: 'query', schema: { type: 'string' } },
          { name: 'district', in: 'query', schema: { type: 'string' } },
          { name: 'status', in: 'query', schema: { type: 'string' } },
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'dateFrom', in: 'query', schema: { type: 'string' } },
          { name: 'dateTo', in: 'query', schema: { type: 'string' } },
          { name: 'sort', in: 'query', schema: { type: 'string' } },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { '200': { description: 'Paginated events list' } },
      },
    },
    '/events/ongoing': { get: { summary: 'List ongoing events', responses: { '200': { description: 'OK' } } } },
    '/events/upcoming': { get: { summary: 'List upcoming events', responses: { '200': { description: 'OK' } } } },
    '/events/completed': { get: { summary: 'List completed events', responses: { '200': { description: 'OK' } } } },
    '/events/{slug}': {
      get: {
        summary: 'Get published event details by slug',
        parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'OK' }, '404': { description: 'Not found' } },
      },
    },
    '/events/{slug}/schedule': {
      get: {
        summary: 'Get day-wise IST programme schedule for an event',
        parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'OK' }, '404': { description: 'Not found' } },
      },
    },
    '/events/{slug}/announcements': {
      get: {
        summary: 'Get published announcements scoped to an event',
        parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'OK' }, '404': { description: 'Not found' } },
      },
    },
    '/states': { get: { summary: 'List Indian states & UTs with event counts', responses: { '200': { description: 'OK' } } } },
    '/states/{slug}': {
      get: {
        summary: 'Get state details, districts, and published events',
        parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'OK' }, '404': { description: 'Not found' } },
      },
    },
    '/states/{slug}/districts': { get: { summary: 'List districts in a state', responses: { '200': { description: 'OK' } } } },
    '/districts': { get: { summary: 'List active districts across India', responses: { '200': { description: 'OK' } } } },
    '/districts/{slug}/events': { get: { summary: 'List events in a district', responses: { '200': { description: 'OK' } } } },
    '/categories': { get: { summary: 'List active event categories', responses: { '200': { description: 'OK' } } } },
    '/calendar': { get: { summary: 'Monthly Ijtema calendar in IST', responses: { '200': { description: 'OK' } } } },
    '/announcements': { get: { summary: 'List active announcements', responses: { '200': { description: 'OK' } } } },
    '/gallery': { get: { summary: 'List public gallery media and event photos', responses: { '200': { description: 'OK' } } } },
    '/blogs': { get: { summary: 'List published guides and blog posts', responses: { '200': { description: 'OK' } } } },
    '/blogs/{slug}': { get: { summary: 'Get published blog article by slug', responses: { '200': { description: 'OK' }, '404': { description: 'Not found' } } } },
    '/pages/{slug}': { get: { summary: 'Get published CMS page by slug', responses: { '200': { description: 'OK' } } } },
    '/menus/{location}': { get: { summary: 'Get navigation menu by location', responses: { '200': { description: 'OK' } } } },
    '/faqs': { get: { summary: 'List published FAQs', responses: { '200': { description: 'OK' } } } },
    '/settings/public': { get: { summary: 'Get public site settings', responses: { '200': { description: 'OK' } } } },
    '/contact': { post: { summary: 'Submit contact enquiry', responses: { '201': { description: 'Created' } } } },
    '/analytics/visit': { post: { summary: 'Track anonymous public portal visit and active heartbeat', responses: { '200': { description: 'Tracked' } } } },
    '/auth/login': { post: { summary: 'Sign in with email & password (or trigger Email OTP challenge)', responses: { '200': { description: 'Authenticated or OTP challenge issued' } } } },
    '/auth/verify-login-otp': { post: { summary: 'Verify 6-digit login Email OTP and complete authentication', responses: { '200': { description: 'Authenticated' } } } },
    '/auth/resend-login-otp': { post: { summary: 'Resend 6-digit login Email OTP from no-reply@ijtema.in', responses: { '200': { description: 'OTP resent' } } } },
    '/auth/refresh': { post: { summary: 'Rotate refresh token & issue new access token', responses: { '200': { description: 'Refreshed' } } } },
    '/auth/logout': { post: { summary: 'Revoke refresh session', responses: { '200': { description: 'Logged out' } } } },
    '/auth/logout-all': { post: { summary: 'Sign out of all active devices and invalidate all refresh tokens', security: bearerSecurity, responses: { '200': { description: 'Logged out everywhere' } } } },
    '/auth/me': { get: { summary: 'Get authenticated admin profile', security: bearerSecurity, responses: { '200': { description: 'OK' } } } },
    '/auth/forgot-password': { post: { summary: 'Request admin password reset link', responses: { '200': { description: 'Accepted' } } } },
    '/auth/reset-password': { post: { summary: 'Complete admin password reset with token', responses: { '200': { description: 'Reset complete' } } } },
    '/admin/dashboard': { get: { summary: 'Admin dashboard metrics & activity', security: bearerSecurity, responses: { '200': { description: 'OK' } } } },
    '/admin/events': {
      get: { summary: 'List scoped admin events', security: bearerSecurity, responses: { '200': { description: 'OK' } } },
      post: { summary: 'Create Ijtema event', security: bearerSecurity, responses: { '201': { description: 'Created' } } },
    },
    '/admin/events/{id}': {
      get: { summary: 'Get scoped admin event by ID', security: bearerSecurity, responses: { '200': { description: 'OK' } } },
      patch: { summary: 'Update scoped event', security: bearerSecurity, responses: { '200': { description: 'Updated' } } },
      delete: { summary: 'Soft delete event', security: bearerSecurity, responses: { '200': { description: 'Deleted' } } },
    },
    '/admin/events/{id}/publish': { post: { summary: 'Publish event', security: bearerSecurity, responses: { '200': { description: 'Published' } } } },
    '/admin/events/{id}/unpublish': { post: { summary: 'Move event to draft', security: bearerSecurity, responses: { '200': { description: 'Drafted' } } } },
    '/admin/events/{id}/submit-approval': { post: { summary: 'Submit event for moderator approval', security: bearerSecurity, responses: { '200': { description: 'Submitted' } } } },
    '/admin/events/{id}/approve': { post: { summary: 'Approve and publish submitted event', security: bearerSecurity, responses: { '200': { description: 'Approved' } } } },
    '/admin/events/{id}/archive': { post: { summary: 'Archive event', security: bearerSecurity, responses: { '200': { description: 'Archived' } } } },
    '/admin/events/{id}/duplicate': { post: { summary: 'Duplicate event as draft', security: bearerSecurity, responses: { '201': { description: 'Duplicated' } } } },
    '/admin/events/{id}/restore': { post: { summary: 'Restore soft-deleted event', security: bearerSecurity, responses: { '200': { description: 'Restored' } } } },
    '/admin/states': {
      get: { summary: 'List states & UTs', security: bearerSecurity, responses: { '200': { description: 'OK' } } },
      post: { summary: 'Create state or UT', security: bearerSecurity, responses: { '201': { description: 'Created' } } },
    },
    '/admin/districts': {
      get: { summary: 'List districts', security: bearerSecurity, responses: { '200': { description: 'OK' } } },
      post: { summary: 'Create district', security: bearerSecurity, responses: { '201': { description: 'Created' } } },
    },
    '/admin/cities': {
      get: { summary: 'List cities', security: bearerSecurity, responses: { '200': { description: 'OK' } } },
      post: { summary: 'Create city', security: bearerSecurity, responses: { '201': { description: 'Created' } } },
    },
    '/admin/venues': {
      get: { summary: 'List venues', security: bearerSecurity, responses: { '200': { description: 'OK' } } },
      post: { summary: 'Create venue', security: bearerSecurity, responses: { '201': { description: 'Created' } } },
    },
    '/admin/categories': {
      get: { summary: 'List event categories', security: bearerSecurity, responses: { '200': { description: 'OK' } } },
      post: { summary: 'Create event category', security: bearerSecurity, responses: { '201': { description: 'Created' } } },
    },
    '/admin/announcements': {
      get: { summary: 'List announcements', security: bearerSecurity, responses: { '200': { description: 'OK' } } },
      post: { summary: 'Create announcement', security: bearerSecurity, responses: { '201': { description: 'Created' } } },
    },
    '/admin/media': {
      get: { summary: 'List media assets', security: bearerSecurity, responses: { '200': { description: 'OK' } } },
      post: { summary: 'Upload image/PDF or register external media URL', security: bearerSecurity, responses: { '201': { description: 'Created' } } },
    },
    '/admin/pages': {
      get: { summary: 'List CMS pages', security: bearerSecurity, responses: { '200': { description: 'OK' } } },
      post: { summary: 'Create CMS page', security: bearerSecurity, responses: { '201': { description: 'Created' } } },
    },
    '/admin/blogs': {
      get: { summary: 'List blog posts', security: bearerSecurity, responses: { '200': { description: 'OK' } } },
      post: { summary: 'Create blog post', security: bearerSecurity, responses: { '201': { description: 'Created' } } },
    },
    '/admin/homepage-sections': {
      get: { summary: 'List homepage sections', security: bearerSecurity, responses: { '200': { description: 'OK' } } },
      put: { summary: 'Reorder and update homepage sections', security: bearerSecurity, responses: { '200': { description: 'OK' } } },
    },
    '/admin/menus': { get: { summary: 'List navigation menus', security: bearerSecurity, responses: { '200': { description: 'OK' } } } },
    '/admin/menus/{location}': { put: { summary: 'Update navigation menu items', security: bearerSecurity, responses: { '200': { description: 'OK' } } } },
    '/admin/faqs': {
      get: { summary: 'List FAQs', security: bearerSecurity, responses: { '200': { description: 'OK' } } },
      post: { summary: 'Create FAQ', security: bearerSecurity, responses: { '201': { description: 'Created' } } },
    },
    '/admin/enquiries': { get: { summary: 'List contact enquiries', security: bearerSecurity, responses: { '200': { description: 'OK' } } } },
    '/admin/notifications': { get: { summary: 'List admin notifications', security: bearerSecurity, responses: { '200': { description: 'OK' } } } },
    '/admin/users': {
      get: { summary: 'List admin users', security: bearerSecurity, responses: { '200': { description: 'OK' } } },
      post: { summary: 'Create admin user', security: bearerSecurity, responses: { '201': { description: 'Created' } } },
    },
    '/admin/users/{id}': {
      patch: { summary: 'Update admin user role, status, scope, or revoked permissions', security: bearerSecurity, responses: { '200': { description: 'Updated' } } },
      delete: { summary: 'Remove admin user permanently', security: bearerSecurity, responses: { '200': { description: 'Deleted' } } },
    },
    '/admin/users/{id}/revoke-sessions': {
      post: { summary: 'Revoke all active sessions for a user', security: bearerSecurity, responses: { '200': { description: 'Sessions revoked' } } },
    },
    '/admin/roles': { get: { summary: 'List RBAC roles and permissions', security: bearerSecurity, responses: { '200': { description: 'OK' } } } },
    '/admin/activity-logs': { get: { summary: 'List audit logs', security: bearerSecurity, responses: { '200': { description: 'OK' } } } },
    '/admin/settings': {
      get: { summary: 'Get global settings and masked SMTP config', security: bearerSecurity, responses: { '200': { description: 'OK' } } },
      patch: { summary: 'Update global website and SMTP settings', security: bearerSecurity, responses: { '200': { description: 'Updated' } } },
    },
    '/admin/settings/test-email': {
      post: { summary: 'Verify SMTP credentials and send a test email', security: bearerSecurity, responses: { '200': { description: 'Test email sent' }, '400': { description: 'SMTP failed' } } },
    },
  },
};
