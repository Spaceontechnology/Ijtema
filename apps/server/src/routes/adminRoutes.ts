import { Router } from 'express';
import multer from 'multer';
import * as evCtrl from '../controllers/adminEventController.js';
import * as contentCtrl from '../controllers/adminContentController.js';
import { authenticate, requireAnyPermission, requirePermission, verifyCsrf } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { AppError } from '../utils/AppError.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = [
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'image/avif',
      'image/svg+xml',
      'application/pdf',
    ];
    if (!allowed.includes(file.mimetype.toLowerCase())) {
      return cb(new AppError(400, 'Unsupported file format. Allowed: JPG, PNG, WebP, AVIF, SVG, PDF.'));
    }
    cb(null, true);
  },
});

export const adminRouter = Router();

adminRouter.use(authenticate);
adminRouter.use(verifyCsrf);

adminRouter.get('/dashboard', requirePermission('dashboard:view'), asyncHandler(evCtrl.getDashboard));

// Events
adminRouter.get('/events', requirePermission('events:read'), asyncHandler(evCtrl.listAdminEvents));
adminRouter.post('/events', requirePermission('events:create'), asyncHandler(evCtrl.createAdminEvent));
adminRouter.get('/events/:id', requirePermission('events:read'), asyncHandler(evCtrl.getAdminEvent));
adminRouter.patch('/events/:id', requirePermission('events:update'), asyncHandler(evCtrl.updateAdminEvent));
adminRouter.delete('/events/:id', requirePermission('events:delete'), asyncHandler(evCtrl.deleteAdminEvent));

adminRouter.post('/events/:id/publish', requirePermission('events:publish'), asyncHandler(evCtrl.publishEvent));
adminRouter.post('/events/:id/unpublish', requirePermission('events:publish'), asyncHandler(evCtrl.unpublishEvent));
adminRouter.post('/events/:id/submit-approval', requirePermission('events:update'), asyncHandler(evCtrl.submitEventForApproval));
adminRouter.post('/events/:id/approve', requirePermission('events:approve'), asyncHandler(evCtrl.publishEvent));
adminRouter.post('/events/:id/archive', requirePermission('events:update'), asyncHandler(evCtrl.archiveEvent));
adminRouter.post('/events/:id/duplicate', requirePermission('events:create'), asyncHandler(evCtrl.duplicateEvent));
adminRouter.post('/events/:id/restore', requirePermission('events:restore'), asyncHandler(evCtrl.restoreEvent));

// Geography & Categories
adminRouter.get('/states', requirePermission('events:read'), asyncHandler(contentCtrl.adminListStates));
adminRouter.post('/states', requirePermission('geography:manage'), asyncHandler(contentCtrl.adminCreateState));
adminRouter.patch('/states/:id', requirePermission('geography:manage'), asyncHandler(contentCtrl.adminUpdateState));
adminRouter.delete('/states/:id', requirePermission('geography:manage'), asyncHandler(contentCtrl.adminDeleteState));

adminRouter.get('/districts', requirePermission('events:read'), asyncHandler(contentCtrl.adminListDistricts));
adminRouter.post('/districts', requirePermission('geography:manage'), asyncHandler(contentCtrl.adminCreateDistrict));
adminRouter.patch('/districts/:id', requirePermission('geography:manage'), asyncHandler(contentCtrl.adminUpdateDistrict));
adminRouter.delete('/districts/:id', requirePermission('geography:manage'), asyncHandler(contentCtrl.adminDeleteDistrict));

adminRouter.get('/cities', requirePermission('events:read'), asyncHandler(contentCtrl.adminListCities));
adminRouter.post('/cities', requirePermission('geography:manage'), asyncHandler(contentCtrl.adminCreateCity));
adminRouter.patch('/cities/:id', requirePermission('geography:manage'), asyncHandler(contentCtrl.adminUpdateCity));
adminRouter.delete('/cities/:id', requirePermission('geography:manage'), asyncHandler(contentCtrl.adminDeleteCity));

adminRouter.get('/venues', requirePermission('events:read'), asyncHandler(contentCtrl.adminListVenues));
adminRouter.post('/venues', requirePermission('geography:manage'), asyncHandler(contentCtrl.adminCreateVenue));
adminRouter.patch('/venues/:id', requirePermission('geography:manage'), asyncHandler(contentCtrl.adminUpdateVenue));
adminRouter.delete('/venues/:id', requirePermission('geography:manage'), asyncHandler(contentCtrl.adminDeleteVenue));

adminRouter.get('/categories', requirePermission('events:read'), asyncHandler(contentCtrl.adminListCategories));
adminRouter.post('/categories', requirePermission('geography:manage'), asyncHandler(contentCtrl.adminCreateCategory));

// Announcements
adminRouter.get('/announcements', requirePermission('announcements:manage'), asyncHandler(contentCtrl.adminListAnnouncements));
adminRouter.post('/announcements', requirePermission('announcements:manage'), asyncHandler(contentCtrl.adminCreateAnnouncement));
adminRouter.patch('/announcements/:id', requirePermission('announcements:manage'), asyncHandler(contentCtrl.adminUpdateAnnouncement));
adminRouter.delete('/announcements/:id', requirePermission('announcements:manage'), asyncHandler(contentCtrl.adminDeleteAnnouncement));

// Media
adminRouter.get('/media', requirePermission('media:manage'), asyncHandler(contentCtrl.adminListMedia));
adminRouter.post('/media', requirePermission('media:manage'), upload.single('file'), asyncHandler(contentCtrl.adminUploadMedia));
adminRouter.delete('/media/:id', requirePermission('media:manage'), asyncHandler(contentCtrl.adminDeleteMedia));

// CMS, Homepage, Menus, FAQs
adminRouter.get('/pages', requirePermission('cms:manage'), asyncHandler(contentCtrl.adminListPages));
adminRouter.post('/pages', requirePermission('cms:manage'), asyncHandler(contentCtrl.adminCreatePage));
adminRouter.patch('/pages/:id', requirePermission('cms:manage'), asyncHandler(contentCtrl.adminUpdatePage));
adminRouter.delete('/pages/:id', requirePermission('cms:manage'), asyncHandler(contentCtrl.adminDeletePage));

adminRouter.get('/homepage-sections', requirePermission('cms:manage'), asyncHandler(contentCtrl.adminListHomepageSections));
adminRouter.put('/homepage-sections', requirePermission('cms:manage'), asyncHandler(contentCtrl.adminUpdateHomepageSections));

adminRouter.get('/menus', requireAnyPermission('cms:manage', 'settings:manage'), asyncHandler(contentCtrl.adminListMenus));
adminRouter.put('/menus/:location', requireAnyPermission('cms:manage', 'settings:manage'), asyncHandler(contentCtrl.adminUpdateMenu));

adminRouter.get('/faqs', requirePermission('cms:manage'), asyncHandler(contentCtrl.adminListFaqs));
adminRouter.post('/faqs', requirePermission('cms:manage'), asyncHandler(contentCtrl.adminCreateFaq));
adminRouter.patch('/faqs/:id', requirePermission('cms:manage'), asyncHandler(contentCtrl.adminUpdateFaq));
adminRouter.delete('/faqs/:id', requirePermission('cms:manage'), asyncHandler(contentCtrl.adminDeleteFaq));

adminRouter.get('/blogs', requirePermission('cms:manage'), asyncHandler(contentCtrl.adminListBlogs));
adminRouter.post('/blogs', requirePermission('cms:manage'), asyncHandler(contentCtrl.adminCreateBlog));
adminRouter.patch('/blogs/:id', requirePermission('cms:manage'), asyncHandler(contentCtrl.adminUpdateBlog));
adminRouter.delete('/blogs/:id', requirePermission('cms:manage'), asyncHandler(contentCtrl.adminDeleteBlog));

// Enquiries, Volunteers & Notifications
adminRouter.get('/enquiries', requirePermission('enquiries:manage'), asyncHandler(contentCtrl.adminListEnquiries));
adminRouter.patch('/enquiries/:id', requirePermission('enquiries:manage'), asyncHandler(contentCtrl.adminUpdateEnquiry));
adminRouter.get('/volunteers', requireAnyPermission('users:manage', 'enquiries:manage'), asyncHandler(contentCtrl.adminListVolunteers));
adminRouter.patch('/volunteers/:id', requireAnyPermission('users:manage', 'enquiries:manage'), asyncHandler(contentCtrl.adminUpdateVolunteer));
adminRouter.post('/volunteers/:id/approve', requirePermission('users:manage'), asyncHandler(contentCtrl.adminApproveVolunteerAccount));
adminRouter.delete('/volunteers/:id', requireAnyPermission('users:manage', 'enquiries:manage'), asyncHandler(contentCtrl.adminDeleteVolunteer));
adminRouter.get('/notifications', requirePermission('dashboard:view'), asyncHandler(contentCtrl.adminListNotifications));
adminRouter.post('/notifications/read-all', requirePermission('dashboard:view'), asyncHandler(contentCtrl.adminMarkNotificationsRead));

// Users, Roles, Activity Logs, Settings
adminRouter.get('/users', requirePermission('users:manage'), asyncHandler(contentCtrl.adminListUsers));
adminRouter.post('/users', requirePermission('users:manage'), asyncHandler(contentCtrl.adminCreateUser));
adminRouter.patch('/users/:id', requirePermission('users:manage'), asyncHandler(contentCtrl.adminUpdateUser));
adminRouter.post('/users/:id/revoke-sessions', requirePermission('users:manage'), asyncHandler(contentCtrl.adminRevokeUserSessions));
adminRouter.delete('/users/:id', requirePermission('users:manage'), asyncHandler(contentCtrl.adminDeleteUser));

adminRouter.get('/roles', requirePermission('roles:manage'), asyncHandler(contentCtrl.adminListRoles));
adminRouter.patch('/roles/:id', requirePermission('roles:manage'), asyncHandler(contentCtrl.adminUpdateRole));

adminRouter.get('/activity-logs', requirePermission('logs:view'), asyncHandler(contentCtrl.adminListActivityLogs));
adminRouter.get('/settings', requirePermission('settings:manage'), asyncHandler(contentCtrl.adminGetSettings));
adminRouter.patch('/settings', requirePermission('settings:manage'), asyncHandler(contentCtrl.adminUpdateSettings));
adminRouter.post('/settings/test-email', requirePermission('settings:manage'), asyncHandler(contentCtrl.adminSendTestEmail));
