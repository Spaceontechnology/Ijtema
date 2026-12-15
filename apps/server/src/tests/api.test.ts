import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import * as mailerModule from '../config/mailer.js';
import { District, EventCategory, State } from '../models/index.js';
import { ensureSeeded, syncDefaultMenuAndBlogs } from '../seeders/seed.js';

const app = createApp();

describe('Ijtema India REST API', () => {
  beforeAll(async () => {
    await connectDatabase();
    await ensureSeeded(true);
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  it('returns healthy status with Asia/Kolkata timezone and DB readiness', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.timezone).toBe('Asia/Kolkata');
    expect(res.body.db?.connected).toBe(true);
  });

  it('rejects unapproved cross-origin CORS requests and allows dev LAN origins', async () => {
    const res = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'https://evil.example.com');
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('CORS_FORBIDDEN');

    const lanRes = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'http://192.168.1.50:5174');
    expect(lanRes.status).toBe(200);
  });

  it('serves home payload with ongoing, upcoming, states, and announcements', async () => {
    const res = await request(app).get('/api/v1/home');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data.ongoingEvents)).toBe(true);
    expect(Array.isArray(res.body.data.upcomingEvents)).toBe(true);
    expect(res.body.data.states.length).toBe(36);
    for (const ev of res.body.data.ongoingEvents) {
      expect(ev.computedStatus.lifecycleStatus).toBe('ongoing');
    }
  });

  it('filters events by state, status, and search query', async () => {
    const res = await request(app).get('/api/v1/events?state=gujarat&status=upcoming');
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    for (const ev of res.body.data) {
      expect(ev.state.slug).toBe('gujarat');
      expect(['upcoming', 'starting_today']).toContain(ev.computedStatus.lifecycleStatus);
    }

    const searchRes = await request(app).get('/api/v1/events?q=Banaskantha');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.some((e: { slug: string }) => e.slug === 'banaskantha-district-ijtema-dec-2026')).toBe(true);
  });

  it('validates and accepts public contact enquiries', async () => {
    const badRes = await request(app).post('/api/v1/contact').send({ name: 'A' });
    expect(badRes.status).toBe(422);

    const goodRes = await request(app).post('/api/v1/contact').send({
      name: 'Imran Patel',
      email: 'imran@example.org',
      subject: 'Station bus timetable clarification',
      message: 'Please confirm morning bus pickup availability from Kalupur station.',
    });
    expect(goodRes.status).toBe(201);
    expect(goodRes.body.success).toBe(true);
  });

  it('generates XML sitemap with published events and excludes drafts', async () => {
    const res = await request(app).get('/sitemap.xml');
    expect(res.status).toBe(200);
    expect(res.text).toContain('/ijtema/gujarat/banaskantha/banaskantha-district-ijtema-dec-2026');
    expect(res.text).toContain('/ijtema/gujarat/ahmedabad/ahmedabad-district-ijtema-dec-2026');
    expect(res.text).not.toContain('/ijtema/gujarat/ahmedabad/gujarat-state-ijtema-2026');
  });

  it('rejects unauthenticated admin requests and enforces CSRF + rotating refresh tokens', async () => {
    const unauth = await request(app).get('/api/v1/admin/dashboard');
    expect(unauth.status).toBe(401);

    const agent = request.agent(app);
    const loginRes = await agent.post('/api/v1/auth/login').send({
      email: env.adminSetupEmail,
      password: env.adminSetupPassword,
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.accessToken).toBeTruthy();
    expect(loginRes.body.data.csrfToken).toBeTruthy();

    // Refresh without CSRF header fails
    const noCsrf = await agent.post('/api/v1/auth/refresh');
    expect(noCsrf.status).toBe(403);

    // Refresh with CSRF header succeeds and rotates token
    const refreshed = await agent
      .post('/api/v1/auth/refresh')
      .set('x-csrf-token', loginRes.body.data.csrfToken);
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.data.accessToken).toBeTruthy();
  });

  it('enforces state-level RBAC scope and invalid state-district rejection', async () => {
    const stateLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'gujarat.admin@ijtemaindia.org',
      password: 'DemoRole@2026!',
    });
    expect(stateLogin.status).toBe(200);
    const token = stateLogin.body.data.accessToken;

    const [gujarat, maharashtra, rajkot, pune, cat] = await Promise.all([
      State.findOne({ slug: 'gujarat' }),
      State.findOne({ slug: 'maharashtra' }),
      District.findOne({ slug: 'rajkot' }),
      District.findOne({ slug: 'pune' }),
      EventCategory.findOne({ slug: 'district-ijtema' }),
    ]);

    // Attempt to create in Maharashtra (outside Gujarat State Admin scope) -> 403
    const forbidden = await request(app)
      .post('/api/v1/admin/events')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Pune Unauthorized Test',
        summary: 'Attempt outside assigned state scope.',
        description: 'Should be rejected by backend RBAC scope verification.',
        category: String(cat!._id),
        state: String(maharashtra!._id),
        district: String(pune!._id),
        venueName: 'Test Ground',
        venueAddress: 'Pune, Maharashtra',
        startDateTime: '2027-01-10T02:30:00.000Z',
        endDateTime: '2027-01-12T14:30:00.000Z',
        organizerName: 'Test Organizer',
      });
    expect(forbidden.status).toBe(403);

    // Attempt mismatched Gujarat + Pune -> 400
    const mismatch = await request(app)
      .post('/api/v1/admin/events')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Mismatched Geography Test',
        summary: 'Mismatched state and district combination.',
        description: 'Should fail hierarchy validation.',
        category: String(cat!._id),
        state: String(gujarat!._id),
        district: String(pune!._id),
        venueName: 'Test Ground',
        venueAddress: 'Gujarat',
        startDateTime: '2027-01-10T02:30:00.000Z',
        endDateTime: '2027-01-12T14:30:00.000Z',
        organizerName: 'Test Organizer',
      });
    expect(mismatch.status).toBe(400);

    // Valid Gujarat + Rajkot creation succeeds
    const valid = await request(app)
      .post('/api/v1/admin/events')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Gondal Road District Gathering',
        summary: 'Valid Gujarat State Admin submission.',
        description: 'Created by Gujarat State Admin within assigned scope.',
        category: String(cat!._id),
        state: String(gujarat!._id),
        district: String(rajkot!._id),
        venueName: 'Gondal Road Sector',
        venueAddress: 'Rajkot, Gujarat',
        startDateTime: '2027-01-15T02:30:00.000Z',
        endDateTime: '2027-01-17T14:30:00.000Z',
        organizerName: 'Rajkot Desk',
        publicationStatus: 'draft',
      });
    expect(valid.status).toBe(201);
    expect(valid.body.data.slug).toBe('gondal-road-district-gathering');
  });

  it('serves published blog articles on /home and /blogs endpoints', async () => {
    const homeRes = await request(app).get('/api/v1/home');
    expect(homeRes.status).toBe(200);
    const headerLabels = homeRes.body.data.menus.header.items.map((i: { label: string }) => i.label);
    expect(headerLabels).toEqual(['Home', 'All Ijtema', 'Calendar', 'Announcements', 'Blog', 'Contact']);

    const listRes = await request(app).get('/api/v1/blogs');
    expect(listRes.status).toBe(200);
    expect(Array.isArray(listRes.body.data)).toBe(true);
    expect(listRes.body.data.length).toBeGreaterThanOrEqual(6);

    const firstSlug = listRes.body.data[0].slug;
    const detailRes = await request(app).get(`/api/v1/blogs/${firstSlug}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.slug).toBe(firstSlug);
  });

  it('validates media URLs and serves OpenAPI docs JSON', async () => {
    const docsRes = await request(app).get('/api/v1/openapi.json');
    expect(docsRes.status).toBe(200);
    expect(docsRes.body.paths['/admin/settings']).toBeTruthy();

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: env.adminSetupEmail,
      password: env.adminSetupPassword,
    });
    expect(loginRes.status).toBe(200);

    const badMedia = await request(app)
      .post('/api/v1/admin/media')
      .set('Authorization', `Bearer ${loginRes.body.data.accessToken}`)
      .send({ title: 'Unsafe Script URL', url: 'javascript:alert(1)' });
    expect(badMedia.status).toBe(400);
    expect(badMedia.body.code).toBe('INVALID_URL');
  });

  it('allows super admin to revoke individual user permissions and remove users while blocking self-delete', async () => {
    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: env.adminSetupEmail,
      password: env.adminSetupPassword,
    });
    expect(adminLogin.status).toBe(200);
    const superToken = adminLogin.body.data.accessToken;
    const superUserId = adminLogin.body.data.user._id;

    // Self-deletion is blocked
    const selfDelete = await request(app)
      .delete(`/api/v1/admin/users/${superUserId}`)
      .set('Authorization', `Bearer ${superToken}`);
    expect(selfDelete.status).toBe(400);
    expect(selfDelete.body.code).toBe('CANNOT_DELETE_SELF');

    const gujarat = await State.findOne({ slug: 'gujarat' });
    const createdRes = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        name: 'Scoped Temp Editor',
        email: 'temp.scoped@ijtemaindia.org',
        password: 'TempPassword@2026!',
        roleSlug: 'state_admin',
        assignedStates: [String(gujarat!._id)],
      });
    expect(createdRes.status).toBe(201);
    const createdUserId = createdRes.body.data._id;

    // Revoke events:create permission from this specific user
    const revokeRes = await request(app)
      .patch(`/api/v1/admin/users/${createdUserId}`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ revokedPermissions: ['events:create'] });
    expect(revokeRes.status).toBe(200);
    expect(revokeRes.body.data.revokedPermissions).toContain('events:create');

    const scopedLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'temp.scoped@ijtemaindia.org',
      password: 'TempPassword@2026!',
    });
    expect(scopedLogin.status).toBe(200);
    expect(scopedLogin.body.data.user.role.permissions).not.toContain('events:create');
    expect(scopedLogin.body.data.user.role.permissions).toContain('events:read');

    const scopedToken = scopedLogin.body.data.accessToken;
    const readEventsRes = await request(app)
      .get('/api/v1/admin/events')
      .set('Authorization', `Bearer ${scopedToken}`);
    expect(readEventsRes.status).toBe(200);

    const blockedCreateRes = await request(app)
      .post('/api/v1/admin/events')
      .set('Authorization', `Bearer ${scopedToken}`)
      .send({ title: 'Blocked Event Creation' });
    expect(blockedCreateRes.status).toBe(403);

    // Delete the user permanently
    const deleteRes = await request(app)
      .delete(`/api/v1/admin/users/${createdUserId}`)
      .set('Authorization', `Bearer ${superToken}`);
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.data.deleted).toBe(true);

    // Existing token is immediately rejected after removal
    const afterDeleteRes = await request(app)
      .get('/api/v1/admin/events')
      .set('Authorization', `Bearer ${scopedToken}`);
    expect(afterDeleteRes.status).toBe(401);
  });

  it('sends login Email OTP from no-reply@ijtema.in and completes verification flow', async () => {
    const prevOtpFlag = env.loginOtpEnabled;
    const capturedMails: Array<{ from?: string; to: string; text: string }> = [];
    const mailSpy = vi
      .spyOn(mailerModule, 'sendMail')
      .mockImplementation(async (params) => {
        capturedMails.push({ from: params.from, to: params.to, text: params.text });
      });

    try {
      env.loginOtpEnabled = true;

      const loginRes = await request(app).post('/api/v1/auth/login').send({
        email: env.adminSetupEmail,
        password: env.adminSetupPassword,
      });
      expect(loginRes.status).toBe(200);
      expect(loginRes.body.data.otpRequired).toBe(true);
      expect(loginRes.body.data.senderEmail).toBe('no-reply@ijtema.in');
      expect(loginRes.body.data.devOtp).toBeUndefined();
      expect(capturedMails).toHaveLength(1);
      expect(capturedMails[0].from).toContain('no-reply@ijtema.in');

      const firstOtp = capturedMails[0].text.match(/\b(\d{6})\b/)?.[1];
      expect(firstOtp).toBeTruthy();

      const badOtpRes = await request(app).post('/api/v1/auth/verify-login-otp').send({
        otpToken: loginRes.body.data.otpToken,
        otp: firstOtp === '000000' ? '111111' : '000000',
      });
      expect(badOtpRes.status).toBe(401);
      expect(badOtpRes.body.code).toBe('INVALID_OTP');

      const resendRes = await request(app).post('/api/v1/auth/resend-login-otp').send({
        otpToken: loginRes.body.data.otpToken,
      });
      expect(resendRes.status).toBe(200);
      expect(resendRes.body.data.otpRequired).toBe(true);
      expect(capturedMails).toHaveLength(2);

      const secondOtp = capturedMails[1].text.match(/\b(\d{6})\b/)?.[1];
      expect(secondOtp).toBeTruthy();

      const verifyRes = await request(app).post('/api/v1/auth/verify-login-otp').send({
        otpToken: resendRes.body.data.otpToken,
        otp: secondOtp,
      });
      expect(verifyRes.status).toBe(200);
      expect(verifyRes.body.data.accessToken).toBeTruthy();
      expect(verifyRes.body.data.csrfToken).toBeTruthy();
      expect(verifyRes.body.data.user.email).toBe(env.adminSetupEmail);
    } finally {
      env.loginOtpEnabled = prevOtpFlag;
      mailSpy.mockRestore();
    }
  });

  it('allows first-time password login, stores encrypted SMTP in admin settings, and activates Email OTP without exposing secrets', async () => {
    // 1. First-time login succeeds directly without OTP when no SMTP is configured
    const firstLogin = await request(app).post('/api/v1/auth/login').send({
      email: env.adminSetupEmail,
      password: env.adminSetupPassword,
    });
    expect(firstLogin.status).toBe(200);
    expect(firstLogin.body.data.otpRequired).toBeUndefined();
    const token = firstLogin.body.data.accessToken;

    const capturedMails: Array<{ from?: string; to: string; text: string }> = [];
    const mailSpy = vi
      .spyOn(mailerModule, 'sendMail')
      .mockImplementation(async (params) => {
        capturedMails.push({ from: params.from, to: params.to, text: params.text });
      });

    try {
      // 2. Save SMTP credentials in Admin Panel -> Website Settings
      const saveRes = await request(app)
        .patch('/api/v1/admin/settings')
        .set('Authorization', `Bearer ${token}`)
        .send({
          smtp: {
            host: 'smtp.ijtema.in',
            port: 465,
            secure: true,
            user: 'no-reply@ijtema.in',
            pass: 'SmtpMailboxSecret!2026',
            from: 'Ijtema India <no-reply@ijtema.in>',
            loginOtpEnabled: true,
          },
        });
      expect(saveRes.status).toBe(200);
      expect(saveRes.body.data.smtp.configured).toBe(true);
      expect(saveRes.body.data.smtp.hasPassword).toBe(true);
      expect(saveRes.body.data.smtp.source).toBe('database');
      expect(saveRes.body.data.smtp.pass).toBeUndefined();
      expect(saveRes.body.data.smtpPassEncrypted).toBeUndefined();

      // 3. Public settings must never expose any SMTP fields
      const publicRes = await request(app).get('/api/v1/settings/public');
      expect(publicRes.status).toBe(200);
      expect(publicRes.body.data.smtpHost).toBeUndefined();
      expect(publicRes.body.data.smtpPassEncrypted).toBeUndefined();

      // 4. Subsequent login automatically requires Email OTP via stored SMTP config
      const otpLogin = await request(app).post('/api/v1/auth/login').send({
        email: env.adminSetupEmail,
        password: env.adminSetupPassword,
      });
      expect(otpLogin.status).toBe(200);
      expect(otpLogin.body.data.otpRequired).toBe(true);
      expect(otpLogin.body.data.senderEmail).toBe('no-reply@ijtema.in');
      expect(capturedMails).toHaveLength(1);

      const otp = capturedMails[0].text.match(/\b(\d{6})\b/)?.[1];
      expect(otp).toBeTruthy();

      const verified = await request(app).post('/api/v1/auth/verify-login-otp').send({
        otpToken: otpLogin.body.data.otpToken,
        otp,
      });
      expect(verified.status).toBe(200);
      expect(verified.body.data.accessToken).toBeTruthy();
    } finally {
      await request(app)
        .patch('/api/v1/admin/settings')
        .set('Authorization', `Bearer ${token}`)
        .send({
          smtp: {
            host: '',
            user: '',
            clearPassword: true,
            loginOtpEnabled: true,
          },
        });
      mailSpy.mockRestore();
    }
  });

  it('tracks visitor visits, reports live active admins & visitors on dashboard, locks brute-force logins, and serves SEO sitemap', async () => {
    // Track anonymous public visitor
    const visitRes = await request(app).post('/api/v1/analytics/visit').send({
      visitorId: 'visitor-test-123456',
      path: '/ijtema',
      isPageView: true,
    });
    expect(visitRes.status).toBe(200);
    expect(visitRes.body.data.tracked).toBe(true);

    // Log in as super admin and verify Cache-Control: no-store + dashboard live analytics
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: env.adminSetupEmail,
      password: env.adminSetupPassword,
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.headers['cache-control']).toContain('no-store');
    const token = loginRes.body.data.accessToken;

    const dashRes = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${token}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.headers['cache-control']).toContain('no-store');
    expect(dashRes.body.data.visitorStats.activeVisitorsNow).toBeGreaterThanOrEqual(1);
    expect(dashRes.body.data.visitorStats.activeVisitorsList.length).toBeGreaterThanOrEqual(1);
    expect(dashRes.body.data.visitorStats.todayUniqueVisitors).toBeGreaterThanOrEqual(1);
    expect(dashRes.body.data.visitorStats.todayPageViews).toBeGreaterThanOrEqual(1);
    expect(dashRes.body.data.activeAdminsNow.length).toBeGreaterThanOrEqual(1);

    // Brute-force lockout on a scoped user after 5 failed attempts -> 423 ACCOUNT_LOCKED
    const gujarat = await State.findOne({ slug: 'gujarat' });
    const lockUserRes = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Lockout Test User',
        email: 'locktest@ijtemaindia.org',
        password: 'ValidPassword@2026!',
        roleSlug: 'state_admin',
        assignedStates: [String(gujarat!._id)],
      });
    expect(lockUserRes.status).toBe(201);

    for (let i = 0; i < 4; i += 1) {
      const failRes = await request(app).post('/api/v1/auth/login').send({
        email: 'locktest@ijtemaindia.org',
        password: 'WrongPassword123',
      });
      expect(failRes.status).toBe(401);
    }

    const fifthFail = await request(app).post('/api/v1/auth/login').send({
      email: 'locktest@ijtemaindia.org',
      password: 'WrongPassword123',
    });
    expect(fifthFail.status).toBe(423);
    expect(fifthFail.body.code).toBe('ACCOUNT_LOCKED');

    // Clean up test user
    await request(app)
      .delete(`/api/v1/admin/users/${lockUserRes.body.data._id}`)
      .set('Authorization', `Bearer ${token}`);

    // SEO & agent-readiness endpoints
    const sitemapRes = await request(app).get('/sitemap.xml');
    expect(sitemapRes.status).toBe(200);
    expect(sitemapRes.text).toContain('<priority>1.0</priority>');

    const robotsRes = await request(app).get('/robots.txt');
    expect(robotsRes.status).toBe(200);
    expect(robotsRes.text).toContain('Content-Signal:');
    expect(robotsRes.text).toContain('Disallow: /admin');

    const llmsRes = await request(app).get('/llms.txt');
    expect(llmsRes.status).toBe(200);
    expect(llmsRes.headers['content-type']).toContain('text/plain');
    expect(llmsRes.text).toMatch(/^# /m);
    expect(llmsRes.text).toMatch(/^> /m);
    expect(llmsRes.text).toContain('](');

    const mcpCardRes = await request(app).get('/.well-known/mcp/server-card.json');
    expect(mcpCardRes.status).toBe(200);
    expect(mcpCardRes.headers['content-type']).toContain('application/json');
    expect(mcpCardRes.body.name).toBe('ijtema-india');
    expect(mcpCardRes.body.version).toBeTruthy();
    expect(mcpCardRes.body.endpointUrl).toBeTruthy();
    expect(mcpCardRes.body.capabilities?.tools).toBeTruthy();
    expect(Array.isArray(mcpCardRes.body.tools)).toBe(true);
  });

  it('allows admins to arrange, add, remove, and validate navigation menus while preserving customizations across sync', async () => {
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: env.adminSetupEmail,
      password: env.adminSetupPassword,
    });
    expect(loginRes.status).toBe(200);
    const token = loginRes.body.data.accessToken as string;

    const listRes = await request(app)
      .get('/api/v1/admin/menus')
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    const headerBefore = listRes.body.data.find((m: { location: string }) => m.location === 'header');
    expect(headerBefore).toBeTruthy();
    const originalItems = headerBefore.items;

    // Reject unsafe javascript: href and invalid menu location
    const badHrefRes = await request(app)
      .put('/api/v1/admin/menus/header')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Primary Header Navigation',
        items: [{ label: 'Bad', href: 'javascript:alert(1)', order: 1, isVisible: true }],
      });
    expect(badHrefRes.status).toBe(422);

    const badLocRes = await request(app)
      .put('/api/v1/admin/menus/unknown_spot')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Nope', items: [] });
    expect(badLocRes.status).toBe(400);

    // Arrange (swap Blog before Calendar), add States, remove Contact
    const arrangedItems = [
      { label: 'Home', href: '/', order: 1, isVisible: true },
      { label: 'Blog', href: '/blog', order: 2, isVisible: true },
      { label: 'Calendar', href: '/calendar', order: 3, isVisible: true },
      { label: 'All Ijtema', href: '/ijtema', order: 4, isVisible: true },
      { label: 'Announcements', href: '/announcements', order: 5, isVisible: true },
      { label: 'States', href: '/states', order: 6, isVisible: true },
    ];

    const saveRes = await request(app)
      .put('/api/v1/admin/menus/header')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Primary Header Navigation', items: arrangedItems });
    expect(saveRes.status).toBe(200);
    expect(saveRes.body.data.isCustomized).toBe(true);
    expect(saveRes.body.data.items.map((i: { label: string }) => i.label)).toEqual([
      'Home',
      'Blog',
      'Calendar',
      'All Ijtema',
      'Announcements',
      'States',
    ]);

    // Server restart sync should preserve customized admin arrangement
    await syncDefaultMenuAndBlogs();
    const homeAfterSync = await request(app).get('/api/v1/home');
    expect(homeAfterSync.status).toBe(200);
    expect(homeAfterSync.body.data.menus.header.items.map((i: { label: string }) => i.label)).toEqual([
      'Home',
      'Blog',
      'Calendar',
      'All Ijtema',
      'Announcements',
      'States',
    ]);

    // Restore original header items cleanly
    const restoreRes = await request(app)
      .put('/api/v1/admin/menus/header')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Primary Header Navigation', items: originalItems });
    expect(restoreRes.status).toBe(200);
  });

  it('serves all 9 December 2026 Gujarat District Ijtema schedules with 3:00 PM start and 2:00 PM end IST', async () => {
    const res = await request(app).get('/api/v1/events?limit=50');
    expect(res.status).toBe(200);
    expect(res.body.data.some((e: { isSampleData?: boolean }) => e.isSampleData === true)).toBe(false);
    expect(
      res.body.data.some((e: { slug: string }) => e.slug === 'gujarat-state-ijtema-2026'),
    ).toBe(false);

    const expected = [
      { slug: 'banaskantha-district-ijtema-dec-2026', range: '13-15 December 2026' },
      { slug: 'sabarkantha-district-ijtema-dec-2026', range: '15-17 December 2026' },
      { slug: 'surendranagar-district-ijtema-dec-2026', range: '17-19 December 2026' },
      { slug: 'kachchh-district-ijtema-dec-2026', range: '19-21 December 2026' },
      { slug: 'jamnagar-district-ijtema-dec-2026', range: '21-23 December 2026' },
      { slug: 'junagadh-district-ijtema-dec-2026', range: '23-25 December 2026' },
      { slug: 'amreli-district-ijtema-dec-2026', range: '25-27 December 2026' },
      { slug: 'bhavnagar-district-ijtema-dec-2026', range: '27-29 December 2026' },
      { slug: 'ahmedabad-district-ijtema-dec-2026', range: '29-31 December 2026' },
    ];

    for (const item of expected) {
      const ev = res.body.data.find((e: { slug: string }) => e.slug === item.slug);
      expect(ev).toBeTruthy();
      expect(ev.title).not.toContain('Dec ');
      expect(ev.isSampleData).toBe(false);
      expect(ev.finalDua?.time).toBe('Approx. 12:00 PM IST');
      expect(ev.computedStatus.istStartFormatted).toBe('03:00 PM');
      expect(ev.computedStatus.istEndFormatted).toBe('02:00 PM');
      expect(ev.computedStatus.istDateRangeLabel).toBe(item.range);
      expect(ev.computedStatus.totalDays).toBe(3);
    }
  });

  it('accepts volunteer applications, emails the user on submission & approval, and creates scoped coordinator login', async () => {
    const mailSpy = vi.spyOn(mailerModule, 'sendMail').mockResolvedValue(undefined);
    const [gujarat, banaskantha] = await Promise.all([
      State.findOne({ slug: 'gujarat' }),
      District.findOne({ slug: 'banaskantha' }),
    ]);
    expect(gujarat).toBeTruthy();
    expect(banaskantha).toBeTruthy();

    // Reject if voluntary unpaid acknowledgement is missing
    const unconfirmedRes = await request(app).post('/api/v1/volunteers').send({
      name: 'Imran Volunteer',
      email: 'volunteer.banaskantha@example.org',
      phone: '+91 98765 43210',
      scopeType: 'district',
      stateId: String(gujarat!._id),
      districtId: String(banaskantha!._id),
      city: 'Palanpur',
      voluntaryAcknowledged: false,
    });
    expect(unconfirmedRes.status).toBe(422);

    // Valid volunteer application
    const applyRes = await request(app).post('/api/v1/volunteers').send({
      name: 'Yusuf Coordinator',
      email: 'yusuf.banaskantha@example.org',
      phone: '+91 98765 43210',
      scopeType: 'district',
      stateId: String(gujarat!._id),
      districtId: String(banaskantha!._id),
      city: 'Palanpur',
      experienceNote: 'Can verify Banaskantha district schedule and ground venue.',
      voluntaryAcknowledged: true,
    });
    expect(applyRes.status).toBe(201);
    const applicationId = applyRes.body.data._id as string;
    expect(applyRes.body.data.status).toBe('pending');

    // User confirmation email sent upon completing application
    expect(
      mailSpy.mock.calls.some(
        ([args]) =>
          args.to === 'yusuf.banaskantha@example.org' &&
          args.subject.includes('Volunteer Application Received'),
      ),
    ).toBe(true);

    // Admin lists volunteers & approves with scoped district_admin account
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: env.adminSetupEmail,
      password: env.adminSetupPassword,
    });
    expect(loginRes.status).toBe(200);
    const adminToken = loginRes.body.data.accessToken as string;

    const adminListRes = await request(app)
      .get('/api/v1/admin/volunteers')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminListRes.status).toBe(200);
    expect(
      adminListRes.body.data.some((v: { _id: string }) => v._id === applicationId),
    ).toBe(true);

    const approveRes = await request(app)
      .post(`/api/v1/admin/volunteers/${applicationId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ adminNotes: 'Verified over phone' });
    expect(approveRes.status).toBe(201);
    expect(approveRes.body.data.user.roleSlug).toBe('district_admin');
    const issuedPassword = approveRes.body.data.issuedPassword as string;
    expect(issuedPassword).toBeTruthy();

    // Approval + portal access email sent to volunteer user
    expect(
      mailSpy.mock.calls.some(
        ([args]) =>
          args.to === 'yusuf.banaskantha@example.org' &&
          args.subject.includes('Volunteer Khidmat Approved') &&
          args.text.includes(issuedPassword),
      ),
    ).toBe(true);
    mailSpy.mockRestore();

    // Approved volunteer can sign in as scoped district_admin
    const volLoginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'yusuf.banaskantha@example.org',
      password: issuedPassword,
    });
    expect(volLoginRes.status).toBe(200);
    expect(volLoginRes.body.data.user.role.slug).toBe('district_admin');
  });

  it('includes Ilol campus layout map and full 3-day English programme on Sabarkantha District Ijtema and supports admin map uploads', async () => {
    const sabRes = await request(app).get('/api/v1/events/sabarkantha-district-ijtema-dec-2026');
    expect(sabRes.status).toBe(200);
    expect(sabRes.body.data.venueName).toContain('Ilol');
    expect(sabRes.body.data.schedules.length).toBe(14);
    expect(
      sabRes.body.data.schedules.some(
        (s: { speaker?: string; title: string }) =>
          s.speaker === 'Maulana Yasin Surat Sahab' && s.title.includes('Maghrib'),
      ),
    ).toBe(true);
    expect(
      sabRes.body.data.schedules.some(
        (s: { speaker?: string; isFinalDua?: boolean; translations?: { gu?: { speaker?: string } } }) =>
          s.speaker === 'Maulana Ismail Sahab' &&
          s.isFinalDua === true &&
          s.translations?.gu?.speaker === 'મૌલાના ઇસ્માઇલ સાહેબ',
      ),
    ).toBe(true);
    expect(sabRes.body.data.translations?.gu?.venueName).toContain('ઈલોલ');
    expect(
      sabRes.body.data.documents.some(
        (d: { docType: string; url: string }) =>
          d.docType === 'venue_map' && d.url.includes('sabarkantha-ilol-dec-2026-map.jpg'),
      ),
    ).toBe(true);

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: env.adminSetupEmail,
      password: env.adminSetupPassword,
    });
    expect(loginRes.status).toBe(200);
    const adminToken = loginRes.body.data.accessToken as string;

    const uploadRes = await request(app)
      .post('/api/v1/admin/media')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('title', 'Test Route Map')
      .field('kind', 'image')
      .attach('file', Buffer.from('fake-png-content'), {
        filename: 'route-map.png',
        contentType: 'image/png',
      });
    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.data.url).toMatch(/^\/uploads\/.*route-map\.png$/);

    const patchRes = await request(app)
      .patch(`/api/v1/admin/events/${sabRes.body.data._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        documents: [
          ...sabRes.body.data.documents,
          {
            title: 'Test Route Map',
            docType: 'venue_map',
            url: uploadRes.body.data.url,
            mimeType: 'image/png',
          },
        ],
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.documents.length).toBeGreaterThanOrEqual(2);

    // Clean up uploaded test file & restore original Sabarkantha document list
    await request(app)
      .patch(`/api/v1/admin/events/${sabRes.body.data._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ documents: sabRes.body.data.documents });
    await request(app)
      .delete(`/api/v1/admin/media/${uploadRes.body.data._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
  });
});
