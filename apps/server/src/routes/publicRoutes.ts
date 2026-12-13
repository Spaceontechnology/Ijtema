import { Router } from 'express';
import * as pubCtrl from '../controllers/publicController.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { contactRateLimiter } from '../middleware/rateLimit.js';

export const publicRouter = Router();

publicRouter.get('/home', asyncHandler(pubCtrl.getHome));
publicRouter.get('/events', asyncHandler(pubCtrl.listEvents));
publicRouter.get('/events/ongoing', asyncHandler(pubCtrl.listOngoingEvents));
publicRouter.get('/events/upcoming', asyncHandler(pubCtrl.listUpcomingEvents));
publicRouter.get('/events/completed', asyncHandler(pubCtrl.listCompletedEvents));
publicRouter.get('/events/:slug', asyncHandler(pubCtrl.getEventBySlug));
publicRouter.get('/events/:slug/schedule', asyncHandler(pubCtrl.getEventSchedule));
publicRouter.get('/events/:slug/announcements', asyncHandler(pubCtrl.getEventAnnouncements));

publicRouter.get('/states', asyncHandler(pubCtrl.listStates));
publicRouter.get('/states/:slug', asyncHandler(pubCtrl.getStateBySlug));
publicRouter.get('/states/:slug/districts', asyncHandler(pubCtrl.listStateDistricts));
publicRouter.get('/districts', asyncHandler(pubCtrl.listAllDistricts));
publicRouter.get('/districts/:slug/events', asyncHandler(pubCtrl.getDistrictEvents));

publicRouter.get('/categories', asyncHandler(pubCtrl.listCategories));
publicRouter.get('/calendar', asyncHandler(pubCtrl.getCalendar));
publicRouter.get('/announcements', asyncHandler(pubCtrl.listAnnouncements));
publicRouter.get('/gallery', asyncHandler(pubCtrl.getGallery));
publicRouter.get('/pages/:slug', asyncHandler(pubCtrl.getPageBySlug));
publicRouter.get('/blogs', asyncHandler(pubCtrl.listBlogs));
publicRouter.get('/blogs/:slug', asyncHandler(pubCtrl.getBlogBySlug));
publicRouter.get('/menus/:location', asyncHandler(pubCtrl.getMenuByLocation));
publicRouter.get('/faqs', asyncHandler(pubCtrl.listFaqs));
publicRouter.get('/settings/public', asyncHandler(pubCtrl.getPublicSettings));
publicRouter.post('/contact', contactRateLimiter, asyncHandler(pubCtrl.submitContactEnquiry));
publicRouter.post('/volunteers', contactRateLimiter, asyncHandler(pubCtrl.submitVolunteerApplication));
publicRouter.post('/analytics/visit', asyncHandler(pubCtrl.trackVisitorVisit));

publicRouter.get('/seo/sitemap.xml', asyncHandler(pubCtrl.getSitemapXml));
publicRouter.get('/seo/robots.txt', pubCtrl.getRobotsTxt);
publicRouter.get('/seo/llms.txt', asyncHandler(pubCtrl.getLlmsTxt));
