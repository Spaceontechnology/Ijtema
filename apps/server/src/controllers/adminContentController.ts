import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import {
  MENU_LOCATIONS,
  adminSettingsUpdateSchema,
  announcementUpsertSchema,
  blogPostUpsertSchema,
  enquiryUpdateSchema,
  faqUpsertSchema,
  menuUpdateSchema,
  pageUpsertSchema,
  testEmailSchema,
  userCreateSchema,
  userUpdateSchema,
  volunteerApproveAccountSchema,
  volunteerUpdateSchema,
  type MenuLocation,
} from '@ijtema/shared';
import { deleteStoredFile, storeUploadedFile } from '../config/cloudinary.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import {
  buildTransactionalEmailHtml,
  resolveSmtpConfig,
  sendMail,
  sendMailWithExplicitConfig,
} from '../config/mailer.js';
import { encryptSecret } from '../utils/secretBox.js';
import {
  ActivityLog,
  Announcement,
  BlogPost,
  City,
  ContactEnquiry,
  District,
  EventCategory,
  FAQ,
  HomepageSection,
  Media,
  Menu,
  Notification,
  Page,
  Permission,
  Role,
  Setting,
  State,
  User,
  Venue,
  VolunteerApplication,
  type IRole,
} from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { recordActivityLog } from '../utils/audit.js';
import { slugify } from '../utils/slugify.js';

export async function adminListStates(_req: Request, res: Response): Promise<void> {
  const states = await State.find().sort({ name: 1 }).lean();
  res.json({ success: true, data: states });
}

export async function adminCreateState(req: Request, res: Response): Promise<void> {
  const { name, code, type, translations, isActive } = req.body;
  if (!name || !code) throw new AppError(400, 'Name and code are required');
  const state = await State.create({
    name,
    slug: slugify(req.body.slug || name),
    code: String(code).toUpperCase(),
    type: type || 'state',
    translations,
    isActive: isActive ?? true,
  });
  res.status(201).json({ success: true, data: state });
}

export async function adminUpdateState(req: Request, res: Response): Promise<void> {
  const { name, slug, code, type, translations, isActive } = req.body;
  const updateData: Record<string, unknown> = { name, type, translations, isActive };
  if (slug) updateData.slug = slugify(String(slug));
  if (code) updateData.code = String(code).toUpperCase();
  Object.keys(updateData).forEach((k) => updateData[k] === undefined && delete updateData[k]);

  const updated = await State.findByIdAndUpdate(req.params.id, updateData, { new: true });
  if (!updated) throw new AppError(404, 'State not found', 'NOT_FOUND');
  res.json({ success: true, data: updated });
}

export async function adminDeleteState(req: Request, res: Response): Promise<void> {
  const districtCount = await District.countDocuments({ state: req.params.id });
  if (districtCount > 0) {
    throw new AppError(409, 'Remove or reassign districts before deleting this state');
  }
  const deleted = await State.findByIdAndDelete(req.params.id);
  if (!deleted) throw new AppError(404, 'State not found', 'NOT_FOUND');
  res.json({ success: true, data: { deleted: true } });
}

export async function adminListDistricts(req: Request, res: Response): Promise<void> {
  const filter: Record<string, unknown> = {};
  if (req.query.state) filter.state = req.query.state;
  const districts = await District.find(filter)
    .populate('state', 'name slug code')
    .sort({ name: 1 })
    .lean();
  res.json({ success: true, data: districts });
}

export async function adminCreateDistrict(req: Request, res: Response): Promise<void> {
  const { name, state, translations, isActive } = req.body;
  if (!name || !state) throw new AppError(400, 'District name and state are required');
  const st = await State.findById(state).lean();
  if (!st) throw new AppError(400, 'Parent state does not exist');

  const district = await District.create({
    name,
    slug: slugify(req.body.slug || `${name}-${st.code}`),
    state,
    translations,
    isActive: isActive ?? true,
  });
  res.status(201).json({ success: true, data: district });
}

export async function adminUpdateDistrict(req: Request, res: Response): Promise<void> {
  const { name, slug, state, translations, isActive } = req.body;
  if (state) {
    const st = await State.findById(state).lean();
    if (!st) throw new AppError(400, 'Parent state does not exist');
  }
  const updateData: Record<string, unknown> = { name, state, translations, isActive };
  if (slug) updateData.slug = slugify(String(slug));
  Object.keys(updateData).forEach((k) => updateData[k] === undefined && delete updateData[k]);

  const updated = await District.findByIdAndUpdate(req.params.id, updateData, { new: true })
    .populate('state', 'name slug code');
  if (!updated) throw new AppError(404, 'District not found', 'NOT_FOUND');
  res.json({ success: true, data: updated });
}

export async function adminDeleteDistrict(req: Request, res: Response): Promise<void> {
  const deleted = await District.findByIdAndDelete(req.params.id);
  if (!deleted) throw new AppError(404, 'District not found', 'NOT_FOUND');
  res.json({ success: true, data: { deleted: true } });
}

export async function adminListCities(req: Request, res: Response): Promise<void> {
  const filter: Record<string, unknown> = {};
  if (req.query.district) filter.district = req.query.district;
  const cities = await City.find(filter)
    .populate('state', 'name slug')
    .populate('district', 'name slug')
    .sort({ name: 1 })
    .lean();
  res.json({ success: true, data: cities });
}

export async function adminCreateCity(req: Request, res: Response): Promise<void> {
  const { name, state, district, isActive } = req.body;
  if (!name || !state || !district) {
    throw new AppError(400, 'City name, state, and district are required');
  }
  const dist = await District.findById(district).lean();
  if (!dist || String(dist.state) !== String(state)) {
    throw new AppError(400, 'District must belong to the selected state');
  }
  const city = await City.create({
    name,
    slug: slugify(req.body.slug || `${name}-${dist.slug}`),
    state,
    district,
    isActive: isActive ?? true,
  });
  res.status(201).json({ success: true, data: city });
}

export async function adminUpdateCity(req: Request, res: Response): Promise<void> {
  const { name, slug, state, district, isActive } = req.body;
  if (state && district) {
    const dist = await District.findById(district).lean();
    if (!dist || String(dist.state) !== String(state)) {
      throw new AppError(400, 'District must belong to the selected state');
    }
  }
  const updateData: Record<string, unknown> = { name, state, district, isActive };
  if (slug) updateData.slug = slugify(String(slug));
  Object.keys(updateData).forEach((k) => updateData[k] === undefined && delete updateData[k]);

  const updated = await City.findByIdAndUpdate(req.params.id, updateData, { new: true });
  if (!updated) throw new AppError(404, 'City not found', 'NOT_FOUND');
  res.json({ success: true, data: updated });
}

export async function adminDeleteCity(req: Request, res: Response): Promise<void> {
  const deleted = await City.findByIdAndDelete(req.params.id);
  if (!deleted) throw new AppError(404, 'City not found', 'NOT_FOUND');
  res.json({ success: true, data: { deleted: true } });
}

export async function adminListVenues(_req: Request, res: Response): Promise<void> {
  const venues = await Venue.find()
    .populate('state', 'name slug')
    .populate('district', 'name slug')
    .populate('city', 'name slug')
    .sort({ name: 1 })
    .lean();
  res.json({ success: true, data: venues });
}

export async function adminCreateVenue(req: Request, res: Response): Promise<void> {
  const { state, district, city, name, address, latitude, longitude, googleMapsUrl, capacityNote, isActive } =
    req.body;
  if (!name || !state || !district) {
    throw new AppError(400, 'Venue name, state, and district are required');
  }
  const dist = await District.findById(district).lean();
  if (!dist || String(dist.state) !== String(state)) {
    throw new AppError(400, 'District must belong to the selected state');
  }
  const venue = await Venue.create({
    name,
    slug: slugify(req.body.slug || `${name}-${Date.now()}`),
    state,
    district,
    city: city || undefined,
    address,
    latitude,
    longitude,
    googleMapsUrl,
    capacityNote,
    isActive: isActive ?? true,
  });
  res.status(201).json({ success: true, data: venue });
}

export async function adminUpdateVenue(req: Request, res: Response): Promise<void> {
  const {
    name,
    slug,
    state,
    district,
    city,
    address,
    latitude,
    longitude,
    googleMapsUrl,
    capacityNote,
    isActive,
  } = req.body;
  if (state && district) {
    const dist = await District.findById(district).lean();
    if (!dist || String(dist.state) !== String(state)) {
      throw new AppError(400, 'District must belong to the selected state');
    }
  }
  const updateData: Record<string, unknown> = {
    name,
    state,
    district,
    city: city || undefined,
    address,
    latitude,
    longitude,
    googleMapsUrl,
    capacityNote,
    isActive,
  };
  if (slug) updateData.slug = slugify(String(slug));
  Object.keys(updateData).forEach((k) => updateData[k] === undefined && delete updateData[k]);

  const updated = await Venue.findByIdAndUpdate(req.params.id, updateData, { new: true });
  if (!updated) throw new AppError(404, 'Venue not found', 'NOT_FOUND');
  res.json({ success: true, data: updated });
}

export async function adminDeleteVenue(req: Request, res: Response): Promise<void> {
  const deleted = await Venue.findByIdAndDelete(req.params.id);
  if (!deleted) throw new AppError(404, 'Venue not found', 'NOT_FOUND');
  res.json({ success: true, data: { deleted: true } });
}

export async function adminListCategories(_req: Request, res: Response): Promise<void> {
  const categories = await EventCategory.find().sort({ name: 1 }).lean();
  res.json({ success: true, data: categories });
}

export async function adminCreateCategory(req: Request, res: Response): Promise<void> {
  const { name, slug, description, translations, isActive } = req.body;
  if (!name) throw new AppError(400, 'Category name is required');
  const cat = await EventCategory.create({
    name,
    slug: slugify(slug || name),
    description,
    translations,
    isActive: isActive ?? true,
  });
  res.status(201).json({ success: true, data: cat });
}

export async function adminListAnnouncements(_req: Request, res: Response): Promise<void> {
  const items = await Announcement.find()
    .populate('event', 'title slug')
    .populate('state', 'name slug')
    .sort({ createdAt: -1 })
    .lean();
  res.json({ success: true, data: items });
}

export async function adminCreateAnnouncement(req: Request, res: Response): Promise<void> {
  const input = announcementUpsertSchema.parse(req.body);
  const item = await Announcement.create({
    ...input,
    slug: `${slugify(input.title)}-${Date.now().toString(36)}`,
    event: input.event || null,
    state: input.state || null,
    expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
    publishedAt: input.isPublished ? new Date() : undefined,
    createdBy: req.user!.id,
  });

  await recordActivityLog({
    req,
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorEmail: req.user!.email,
    action: 'announcement.create',
    entityType: 'Announcement',
    entityId: String(item._id),
    summary: `Created announcement "${item.title}"`,
  });

  res.status(201).json({ success: true, data: item });
}

export async function adminUpdateAnnouncement(req: Request, res: Response): Promise<void> {
  const input = announcementUpsertSchema.partial().parse(req.body);
  const updated = await Announcement.findByIdAndUpdate(
    req.params.id,
    {
      ...input,
      ...(input.event !== undefined ? { event: input.event || null } : {}),
      ...(input.state !== undefined ? { state: input.state || null } : {}),
      ...(input.expiresAt !== undefined
        ? { expiresAt: input.expiresAt ? new Date(input.expiresAt) : null }
        : {}),
    },
    { new: true },
  );
  if (!updated) throw new AppError(404, 'Announcement not found', 'NOT_FOUND');

  await recordActivityLog({
    req,
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorEmail: req.user!.email,
    action: 'announcement.update',
    entityType: 'Announcement',
    entityId: String(updated._id),
    summary: `Updated announcement "${updated.title}"`,
  });

  res.json({ success: true, data: updated });
}

export async function adminDeleteAnnouncement(req: Request, res: Response): Promise<void> {
  const deleted = await Announcement.findByIdAndDelete(req.params.id);
  if (!deleted) throw new AppError(404, 'Announcement not found', 'NOT_FOUND');
  res.json({ success: true, data: { deleted: true } });
}

export async function adminListMedia(_req: Request, res: Response): Promise<void> {
  const items = await Media.find()
    .populate('event', 'title slug')
    .sort({ createdAt: -1 })
    .lean();
  res.json({ success: true, data: items });
}

export async function adminUploadMedia(req: Request, res: Response): Promise<void> {
  if (req.file) {
    const stored = await storeUploadedFile(req.file, String(req.body.folder || 'general'));
    const kind =
      (req.body.kind as 'image' | 'document' | 'poster' | 'video_link') ||
      (req.file.mimetype.startsWith('image/') ? 'image' : 'document');
    const created = await Media.create({
      title: req.body.title || req.file.originalname,
      url: stored.url,
      publicId: stored.publicId,
      storage: stored.storage,
      folder: req.body.folder || 'general',
      mimeType: req.file.mimetype,
      sizeBytes: req.file.size,
      altText: req.body.altText || req.body.title || req.file.originalname,
      kind,
      event: req.body.event || null,
      uploadedBy: req.user!.id,
    });
    res.status(201).json({ success: true, data: created });
    return;
  }

  if (req.body.url) {
    const rawUrl = String(req.body.url).trim();
    if (!/^https?:\/\//i.test(rawUrl) && !rawUrl.startsWith('/')) {
      throw new AppError(400, 'Media URL must start with http://, https://, or /', 'INVALID_URL');
    }
    const created = await Media.create({
      title: req.body.title || 'External Media',
      url: rawUrl,
      storage: 'external',
      folder: req.body.folder || 'general',
      mimeType: req.body.mimeType || 'text/html',
      altText: req.body.altText || req.body.title || 'Media asset',
      kind: req.body.kind || 'video_link',
      event: req.body.event || null,
      uploadedBy: req.user!.id,
    });
    res.status(201).json({ success: true, data: created });
    return;
  }

  throw new AppError(400, 'Please provide a file upload or external URL');
}

export async function adminDeleteMedia(req: Request, res: Response): Promise<void> {
  const existing = await Media.findByIdAndDelete(req.params.id);
  if (!existing) throw new AppError(404, 'Media item not found', 'NOT_FOUND');

  await deleteStoredFile({
    storage: existing.storage,
    url: existing.url,
    publicId: existing.publicId,
  });

  await recordActivityLog({
    req,
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorEmail: req.user!.email,
    action: 'media.delete',
    entityType: 'Media',
    entityId: String(existing._id),
    summary: `Deleted media asset "${existing.title}"`,
  });

  res.json({ success: true, data: { deleted: true } });
}

export async function adminListPages(_req: Request, res: Response): Promise<void> {
  const pages = await Page.find().sort({ isSystem: -1, title: 1 }).lean();
  res.json({ success: true, data: pages });
}

export async function adminCreatePage(req: Request, res: Response): Promise<void> {
  const input = pageUpsertSchema.parse(req.body);
  const page = await Page.create({
    ...input,
    slug: slugify(input.slug || input.title),
    updatedBy: req.user!.id,
  });
  res.status(201).json({ success: true, data: page });
}

export async function adminUpdatePage(req: Request, res: Response): Promise<void> {
  const input = pageUpsertSchema.partial().parse(req.body);
  const updateData: Record<string, unknown> = { ...input, updatedBy: req.user!.id };
  if (input.slug) updateData.slug = slugify(input.slug);
  const updated = await Page.findByIdAndUpdate(req.params.id, updateData, { new: true });
  if (!updated) throw new AppError(404, 'Page not found', 'NOT_FOUND');
  res.json({ success: true, data: updated });
}

export async function adminDeletePage(req: Request, res: Response): Promise<void> {
  const page = await Page.findById(req.params.id);
  if (!page) throw new AppError(404, 'Page not found', 'NOT_FOUND');
  if (page.isSystem) throw new AppError(400, 'System legal/policy pages cannot be deleted');
  await page.deleteOne();
  res.json({ success: true, data: { deleted: true } });
}

export async function adminListHomepageSections(_req: Request, res: Response): Promise<void> {
  const sections = await HomepageSection.find().sort({ order: 1 }).lean();
  res.json({ success: true, data: sections });
}

export async function adminUpdateHomepageSections(req: Request, res: Response): Promise<void> {
  const items = Array.isArray(req.body.sections) ? req.body.sections : [];
  const results = [];
  for (const item of items) {
    if (!item._id) continue;
    const updated = await HomepageSection.findByIdAndUpdate(
      item._id,
      {
        title: item.title,
        subtitle: item.subtitle,
        isVisible: item.isVisible,
        order: item.order,
        content: item.content,
        translations: item.translations,
      },
      { new: true },
    );
    if (updated) results.push(updated);
  }
  res.json({ success: true, data: results });
}

const MENU_LOCATION_ORDER: Record<string, number> = {
  header: 1,
  footer_quick: 2,
  footer_legal: 3,
  mobile_more: 4,
};

const DEFAULT_MENU_NAMES: Record<MenuLocation, string> = {
  header: 'Primary Header Navigation',
  footer_quick: 'Footer Quick Links',
  footer_legal: 'Footer Legal & Info',
  mobile_more: 'Mobile Drawer Extra Links',
};

export async function adminListMenus(_req: Request, res: Response): Promise<void> {
  const menus = await Menu.find().lean();
  const normalized = menus
    .map((menu) => ({
      ...menu,
      items: [...(menu.items ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    }))
    .sort(
      (a, b) =>
        (MENU_LOCATION_ORDER[a.location] ?? 99) - (MENU_LOCATION_ORDER[b.location] ?? 99),
    );
  res.json({ success: true, data: normalized });
}

export async function adminUpdateMenu(req: Request, res: Response): Promise<void> {
  const location = String(req.params.location ?? '') as MenuLocation;
  if (!MENU_LOCATIONS.includes(location)) {
    throw new AppError(400, 'Invalid menu location', 'INVALID_MENU_LOCATION');
  }

  const input = menuUpdateSchema.parse(req.body);
  const normalizedItems = input.items.map((item, idx) => {
    const looksExternal = /^https?:\/\//i.test(item.href);
    return {
      label: item.label,
      href: item.href,
      order: idx + 1,
      isExternal: Boolean(item.isExternal || looksExternal),
      isVisible: item.isVisible !== false,
      ...(item.translations ? { translations: item.translations } : {}),
    };
  });

  const menuName = input.name || DEFAULT_MENU_NAMES[location];
  const updated = await Menu.findOneAndUpdate(
    { location },
    {
      $set: {
        name: menuName,
        items: normalizedItems,
        isCustomized: true,
      },
    },
    { new: true, upsert: true },
  );

  await recordActivityLog({
    req,
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorEmail: req.user!.email,
    action: 'menu.update',
    entityType: 'Menu',
    entityId: String(updated._id),
    summary: `Updated ${menuName} (${normalizedItems.length} links)`,
  });

  res.json({ success: true, data: updated });
}

export async function adminListFaqs(_req: Request, res: Response): Promise<void> {
  const faqs = await FAQ.find().sort({ order: 1, createdAt: 1 }).lean();
  res.json({ success: true, data: faqs });
}

export async function adminCreateFaq(req: Request, res: Response): Promise<void> {
  const input = faqUpsertSchema.parse(req.body);
  const faq = await FAQ.create(input);
  res.status(201).json({ success: true, data: faq });
}

export async function adminUpdateFaq(req: Request, res: Response): Promise<void> {
  const input = faqUpsertSchema.partial().parse(req.body);
  const updated = await FAQ.findByIdAndUpdate(req.params.id, input, { new: true });
  if (!updated) throw new AppError(404, 'FAQ not found', 'NOT_FOUND');
  res.json({ success: true, data: updated });
}

export async function adminDeleteFaq(req: Request, res: Response): Promise<void> {
  const deleted = await FAQ.findByIdAndDelete(req.params.id);
  if (!deleted) throw new AppError(404, 'FAQ not found', 'NOT_FOUND');
  res.json({ success: true, data: { deleted: true } });
}

export async function adminListBlogs(_req: Request, res: Response): Promise<void> {
  const blogs = await BlogPost.find().sort({ publishedAt: -1, createdAt: -1 }).lean();
  res.json({ success: true, data: blogs });
}

export async function adminCreateBlog(req: Request, res: Response): Promise<void> {
  const input = blogPostUpsertSchema.parse(req.body);
  const blog = await BlogPost.create({
    ...input,
    slug: slugify(input.slug || input.title),
    coverImageUrl: input.coverImageUrl || '/images/card-ijtema.webp',
    updatedBy: req.user!.id,
  });

  await recordActivityLog({
    req,
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorEmail: req.user!.email,
    action: 'blog.create',
    entityType: 'BlogPost',
    entityId: String(blog._id),
    summary: `Created blog post: ${blog.title}`,
  });

  res.status(201).json({ success: true, data: blog });
}

export async function adminUpdateBlog(req: Request, res: Response): Promise<void> {
  const input = blogPostUpsertSchema.partial().parse(req.body);
  const updateData: Record<string, unknown> = { ...input, updatedBy: req.user!.id };
  if (input.slug) updateData.slug = slugify(input.slug);

  const updated = await BlogPost.findByIdAndUpdate(req.params.id, updateData, { new: true });
  if (!updated) throw new AppError(404, 'Blog post not found', 'NOT_FOUND');

  await recordActivityLog({
    req,
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorEmail: req.user!.email,
    action: 'blog.update',
    entityType: 'BlogPost',
    entityId: String(updated._id),
    summary: `Updated blog post: ${updated.title}`,
  });

  res.json({ success: true, data: updated });
}

export async function adminDeleteBlog(req: Request, res: Response): Promise<void> {
  const deleted = await BlogPost.findByIdAndDelete(req.params.id);
  if (deleted) {
    await recordActivityLog({
      req,
      actorId: req.user!.id,
      actorName: req.user!.name,
      actorEmail: req.user!.email,
      action: 'blog.delete',
      entityType: 'BlogPost',
      entityId: String(deleted._id),
      summary: `Deleted blog post: ${deleted.title}`,
    });
  }
  res.json({ success: true, data: { deleted: true } });
}

export async function adminListEnquiries(_req: Request, res: Response): Promise<void> {
  const items = await ContactEnquiry.find()
    .populate('event', 'title slug')
    .sort({ createdAt: -1 })
    .lean();
  res.json({ success: true, data: items });
}

export async function adminUpdateEnquiry(req: Request, res: Response): Promise<void> {
  const input = enquiryUpdateSchema.parse(req.body);
  const updated = await ContactEnquiry.findByIdAndUpdate(
    req.params.id,
    { status: input.status, adminNotes: input.adminNotes, reviewedBy: req.user!.id },
    { new: true },
  );
  if (!updated) throw new AppError(404, 'Enquiry not found', 'NOT_FOUND');
  res.json({ success: true, data: updated });
}

export async function adminListVolunteers(req: Request, res: Response): Promise<void> {
  const filter: Record<string, unknown> = {};
  const status = String(req.query.status ?? '').trim();
  if (status && ['pending', 'approved', 'rejected'].includes(status)) {
    filter.status = status;
  }
  const items = await VolunteerApplication.find(filter)
    .populate('state', 'name slug')
    .populate('district', 'name slug')
    .sort({ createdAt: -1 })
    .lean();
  res.json({ success: true, data: items });
}

export async function adminUpdateVolunteer(req: Request, res: Response): Promise<void> {
  const input = volunteerUpdateSchema.parse(req.body);
  const previous = await VolunteerApplication.findById(req.params.id).lean();
  if (!previous) throw new AppError(404, 'Volunteer application not found', 'NOT_FOUND');

  const updateData: Record<string, unknown> = {
    reviewedBy: req.user!.id,
    reviewedAt: new Date(),
  };
  if (input.status !== undefined) updateData.status = input.status;
  if (input.adminNotes !== undefined) updateData.adminNotes = input.adminNotes;

  const updated = await VolunteerApplication.findByIdAndUpdate(req.params.id, updateData, {
    new: true,
  })
    .populate('state', 'name slug')
    .populate('district', 'name slug');
  if (!updated) throw new AppError(404, 'Volunteer application not found', 'NOT_FOUND');

  if (previous.status !== 'approved' && updated.status === 'approved') {
    const areaLabel = [updated.districtName, updated.city, updated.stateName]
      .filter(Boolean)
      .join(', ');
    const siteUrl = (env.publicSiteUrl || 'https://ijtema.in').replace(/\/$/, '');
    try {
      await sendMail({
        to: updated.email,
        subject: 'Volunteer Khidmat Approved - Ijtema India',
        text: `Assalamu Alaikum ${updated.name},\n\nYour voluntary khidmat application for ${areaLabel} has been approved by the Ijtema India coordination desk.\n\nThank you for helping share verified Ijtema schedules and venue updates with the community for Sawab.\n\n- Ijtema India (${siteUrl})`,
        html: buildTransactionalEmailHtml({
          title: 'Volunteer Khidmat Approved',
          greeting: `Assalamu Alaikum ${updated.name},`,
          bodyLines: [
            `Your voluntary khidmat application for ${areaLabel} has been approved by our coordination desk.`,
            'Our team will coordinate with you on phone or WhatsApp regarding local Ijtema dates and schedule updates.',
          ],
          details: [
            { label: 'Approved Area', value: areaLabel },
            { label: 'Scope', value: updated.scopeType === 'state' ? 'State-wise' : 'District-wise' },
            { label: 'Status', value: 'Approved' },
          ],
          siteUrl,
        }),
      });
    } catch (err) {
      logger.warn({ err, to: updated.email }, 'Failed to send volunteer status approval email');
    }
  }

  await recordActivityLog({
    req,
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorEmail: req.user!.email,
    action: 'volunteer.update',
    entityType: 'VolunteerApplication',
    entityId: String(updated._id),
    summary: `Updated volunteer application (${updated.name}) status to ${updated.status}`,
  });

  res.json({ success: true, data: updated });
}

export async function adminApproveVolunteerAccount(req: Request, res: Response): Promise<void> {
  const input = volunteerApproveAccountSchema.parse(req.body);
  const appDoc = await VolunteerApplication.findById(req.params.id);
  if (!appDoc) throw new AppError(404, 'Volunteer application not found', 'NOT_FOUND');

  if (appDoc.createdUserId) {
    throw new AppError(409, 'A portal account has already been created for this volunteer', 'ALREADY_PROVISIONED');
  }

  const existingUser = await User.findOne({ email: appDoc.email.toLowerCase() }).lean();
  if (existingUser) {
    throw new AppError(
      409,
      'An admin user with this email already exists. Manage their scope in Users.',
      'USER_EXISTS',
    );
  }

  const targetRoleSlug =
    appDoc.scopeType === 'district' && appDoc.district ? 'district_admin' : 'state_admin';
  const roleDoc = await Role.findOne({ slug: targetRoleSlug });
  if (!roleDoc) {
    throw new AppError(500, `Role ${targetRoleSlug} not found`, 'ROLE_NOT_FOUND');
  }

  const plainPassword =
    input.password && input.password.trim().length >= 8
      ? input.password.trim()
      : `${crypto.randomBytes(6).toString('base64url')}A9!`;
  const passwordHash = await bcrypt.hash(plainPassword, 12);

  const createdUser = await User.create({
    name: appDoc.name,
    email: appDoc.email.toLowerCase(),
    passwordHash,
    role: roleDoc._id,
    assignedStates: appDoc.state ? [appDoc.state] : [],
    assignedDistricts: appDoc.district ? [appDoc.district] : [],
    assignedEvents: [],
    isActive: true,
  });

  appDoc.status = 'approved';
  appDoc.createdUserId = createdUser._id as unknown as typeof appDoc.createdUserId;
  appDoc.reviewedBy = req.user!.id as unknown as typeof appDoc.reviewedBy;
  appDoc.reviewedAt = new Date();
  if (input.adminNotes !== undefined) appDoc.adminNotes = input.adminNotes;
  await appDoc.save();

  await recordActivityLog({
    req,
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorEmail: req.user!.email,
    action: 'volunteer.approve_account',
    entityType: 'VolunteerApplication',
    entityId: String(appDoc._id),
    summary: `Approved volunteer ${appDoc.name} and created ${targetRoleSlug} login (${appDoc.stateName}${appDoc.districtName ? ` / ${appDoc.districtName}` : ''})`,
  });

  const areaLabel = [appDoc.districtName, appDoc.city, appDoc.stateName].filter(Boolean).join(', ');
  const adminLoginUrl = `${(env.adminUrl || 'https://admin.ijtema.in').replace(/\/$/, '')}/login`;
  const siteUrl = (env.publicSiteUrl || 'https://ijtema.in').replace(/\/$/, '');
  const roleLabel = targetRoleSlug === 'district_admin' ? 'District Coordinator' : 'State Coordinator';

  try {
    await sendMail({
      to: appDoc.email.toLowerCase(),
      subject: 'Volunteer Khidmat Approved - Ijtema India Coordinator Access',
      text: `Assalamu Alaikum ${appDoc.name},\n\nYour voluntary khidmat application has been approved! Your scoped ${roleLabel} access for ${areaLabel} is now active.\n\nAdmin Portal Login: ${adminLoginUrl}\nEmail: ${appDoc.email.toLowerCase()}\nTemporary Password: ${plainPassword}\n\nPlease sign in and change or protect your credentials. JazakAllahu Khayran for helping keep Ijtema details accurate.\n\n- Ijtema India`,
      html: buildTransactionalEmailHtml({
        title: 'Volunteer Khidmat Approved',
        greeting: `Assalamu Alaikum ${appDoc.name},`,
        bodyLines: [
          `Your voluntary khidmat application for ${areaLabel} has been approved, and your coordinator portal account is ready.`,
          'You can now sign in to submit and update verified Ijtema dates, timings, and venue details within your assigned area.',
        ],
        details: [
          { label: 'Assigned Role', value: roleLabel },
          { label: 'Assigned Area', value: areaLabel },
          { label: 'Portal Login URL', value: adminLoginUrl },
          { label: 'Email', value: appDoc.email.toLowerCase() },
          { label: 'Initial Password', value: plainPassword },
        ],
        footerNote:
          'JazakAllahu Khayran for serving the community through voluntary khidmat on Ijtema India.',
        siteUrl,
      }),
    });
  } catch (err) {
    logger.warn({ err, to: appDoc.email }, 'Failed to send volunteer coordinator approval email');
  }

  res.status(201).json({
    success: true,
    data: {
      application: appDoc,
      user: {
        _id: createdUser._id,
        name: createdUser.name,
        email: createdUser.email,
        roleSlug: targetRoleSlug,
      },
      issuedPassword: input.password && input.password.trim().length >= 8 ? undefined : plainPassword,
    },
    message: 'Volunteer approved and scoped coordinator login created.',
  });
}

export async function adminDeleteVolunteer(req: Request, res: Response): Promise<void> {
  const deleted = await VolunteerApplication.findByIdAndDelete(req.params.id);
  if (!deleted) throw new AppError(404, 'Volunteer application not found', 'NOT_FOUND');

  await recordActivityLog({
    req,
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorEmail: req.user!.email,
    action: 'volunteer.delete',
    entityType: 'VolunteerApplication',
    entityId: String(deleted._id),
    summary: `Removed volunteer application for ${deleted.name}`,
  });

  res.json({ success: true, data: { deleted: true } });
}

export async function adminListNotifications(_req: Request, res: Response): Promise<void> {
  const items = await Notification.find().sort({ createdAt: -1 }).limit(30).lean();
  res.json({ success: true, data: items });
}

export async function adminMarkNotificationsRead(_req: Request, res: Response): Promise<void> {
  await Notification.updateMany({ isRead: false }, { isRead: true });
  res.json({ success: true, data: { markedRead: true } });
}

export async function adminListUsers(_req: Request, res: Response): Promise<void> {
  const now = new Date();
  const users = await User.find()
    .select('+refreshTokens')
    .populate('role', 'name slug permissionCodes')
    .populate('assignedStates', 'name slug code')
    .populate('assignedDistricts', 'name slug')
    .sort({ createdAt: -1 })
    .lean();

  const sanitized = users.map(({ refreshTokens, ...u }) => ({
    ...u,
    activeSessionCount: Array.isArray(refreshTokens)
      ? refreshTokens.filter((t) => new Date(t.expiresAt) > now).length
      : 0,
  }));
  res.json({ success: true, data: sanitized });
}

async function assertAnotherActiveSuperAdminExists(excludeUserId: string): Promise<void> {
  const superAdminRole = await Role.findOne({ slug: 'super_admin' }).lean();
  if (!superAdminRole) return;
  const remaining = await User.countDocuments({
    _id: { $ne: excludeUserId },
    role: superAdminRole._id,
    isActive: true,
  });
  if (remaining === 0) {
    throw new AppError(
      400,
      'Cannot remove or deactivate the last active Super Admin account',
      'CANNOT_DELETE_LAST_SUPER_ADMIN',
    );
  }
}

export async function adminCreateUser(req: Request, res: Response): Promise<void> {
  const input = userCreateSchema.parse(req.body);
  const role = await Role.findOne({ slug: input.roleSlug }).lean();
  if (!role) throw new AppError(400, 'Role not found');

  const passwordHash = await bcrypt.hash(input.password, 12);
  const user = await User.create({
    name: input.name,
    email: input.email.toLowerCase(),
    passwordHash,
    role: role._id,
    assignedStates: input.assignedStates,
    assignedDistricts: input.assignedDistricts,
    assignedEvents: input.assignedEvents,
    isActive: input.isActive,
  });

  await recordActivityLog({
    req,
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorEmail: req.user!.email,
    action: 'user.create',
    entityType: 'User',
    entityId: String(user._id),
    summary: `Created user ${user.name} (${role.name})`,
  });

  const populated = await User.findById(user._id)
    .populate('role', 'name slug permissionCodes')
    .populate('assignedStates', 'name slug')
    .populate('assignedDistricts', 'name slug');
  res.status(201).json({ success: true, data: populated });
}

export async function adminUpdateUser(req: Request, res: Response): Promise<void> {
  const input = userUpdateSchema.parse(req.body);
  const existing = await User.findById(req.params.id).populate('role', 'name slug permissionCodes');
  if (!existing) throw new AppError(404, 'User not found', 'NOT_FOUND');

  const currentRole = existing.role as unknown as IRole | undefined;
  let nextRoleSlug = currentRole?.slug;

  const updatePayload: Record<string, unknown> = {
    name: input.name,
    isActive: input.isActive,
    assignedStates: input.assignedStates,
    assignedDistricts: input.assignedDistricts,
    assignedEvents: input.assignedEvents,
  };

  if (String(existing._id) === req.user!.id && input.isActive === false) {
    throw new AppError(400, 'You cannot deactivate your own account', 'CANNOT_DEACTIVATE_SELF');
  }

  if (input.roleSlug) {
    const role = await Role.findOne({ slug: input.roleSlug }).lean();
    if (!role) throw new AppError(400, 'Invalid role');
    updatePayload.role = role._id;
    nextRoleSlug = role.slug;
  }

  if (
    currentRole?.slug === 'super_admin' &&
    existing.isActive &&
    (nextRoleSlug !== 'super_admin' || input.isActive === false)
  ) {
    await assertAnotherActiveSuperAdminExists(String(existing._id));
  }

  if (input.revokedPermissions !== undefined) {
    if (nextRoleSlug === 'super_admin' && input.revokedPermissions.length > 0) {
      throw new AppError(400, 'Super Admin permissions cannot be restricted');
    }
    updatePayload.revokedPermissions = [...new Set(input.revokedPermissions)];
  } else if (nextRoleSlug === 'super_admin') {
    updatePayload.revokedPermissions = [];
  }

  if (input.password) {
    updatePayload.passwordHash = await bcrypt.hash(input.password, 12);
  }
  if (input.password || input.isActive === false) {
    updatePayload.refreshTokens = [];
  }

  Object.keys(updatePayload).forEach(
    (k) => updatePayload[k] === undefined && delete updatePayload[k],
  );

  const updated = await User.findByIdAndUpdate(req.params.id, updatePayload, { new: true })
    .populate('role', 'name slug permissionCodes')
    .populate('assignedStates', 'name slug')
    .populate('assignedDistricts', 'name slug');
  if (!updated) throw new AppError(404, 'User not found', 'NOT_FOUND');

  await recordActivityLog({
    req,
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorEmail: req.user!.email,
    action: 'user.update',
    entityType: 'User',
    entityId: String(updated._id),
    summary: `Updated user permissions or profile for ${updated.name}`,
  });

  res.json({ success: true, data: updated });
}

export async function adminDeleteUser(req: Request, res: Response): Promise<void> {
  if (String(req.params.id) === req.user!.id) {
    throw new AppError(400, 'You cannot remove your own account', 'CANNOT_DELETE_SELF');
  }

  const existing = await User.findById(req.params.id).populate('role', 'name slug').lean();
  if (!existing) throw new AppError(404, 'User not found', 'NOT_FOUND');

  const role = existing.role as unknown as IRole | undefined;
  if (role?.slug === 'super_admin' && existing.isActive) {
    await assertAnotherActiveSuperAdminExists(String(existing._id));
  }

  await User.findByIdAndDelete(req.params.id);

  await recordActivityLog({
    req,
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorEmail: req.user!.email,
    action: 'user.delete',
    entityType: 'User',
    entityId: String(existing._id),
    summary: `Removed admin user ${existing.name} (${existing.email})`,
  });

  res.json({ success: true, data: { deleted: true } });
}

export async function adminRevokeUserSessions(req: Request, res: Response): Promise<void> {
  const target = await User.findByIdAndUpdate(
    req.params.id,
    {
      $set: {
        refreshTokens: [],
        loginOtpHash: undefined,
        loginOtpExpiresAt: undefined,
        loginOtpTokenId: undefined,
      },
    },
    { new: true },
  ).lean();
  if (!target) throw new AppError(404, 'User not found', 'NOT_FOUND');

  await recordActivityLog({
    req,
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorEmail: req.user!.email,
    action: 'user.revoke_sessions',
    entityType: 'User',
    entityId: String(target._id),
    summary: `Signed out all active sessions for ${target.name} (${target.email})`,
  });

  res.json({ success: true, data: { revoked: true } });
}

export async function adminListRoles(_req: Request, res: Response): Promise<void> {
  const [roles, permissions] = await Promise.all([
    Role.find().sort({ name: 1 }).lean(),
    Permission.find().sort({ module: 1, code: 1 }).lean(),
  ]);
  res.json({ success: true, data: { roles, permissions } });
}

export async function adminUpdateRole(req: Request, res: Response): Promise<void> {
  const role = await Role.findById(req.params.id);
  if (!role) throw new AppError(404, 'Role not found', 'NOT_FOUND');
  if (role.slug === 'super_admin') {
    throw new AppError(400, 'Super Admin permissions cannot be restricted');
  }

  const permissionCodes: string[] = Array.isArray(req.body.permissionCodes)
    ? req.body.permissionCodes
    : role.permissionCodes;
  const matchedPerms = await Permission.find({ code: { $in: permissionCodes } }).lean();

  role.name = req.body.name ?? role.name;
  role.description = req.body.description ?? role.description;
  role.permissionCodes = permissionCodes;
  role.permissions = matchedPerms.map((p) => p._id);
  await role.save();

  await recordActivityLog({
    req,
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorEmail: req.user!.email,
    action: 'role.update',
    entityType: 'Role',
    entityId: String(role._id),
    summary: `Updated permissions for role ${role.name}`,
  });

  res.json({ success: true, data: role });
}

export async function adminListActivityLogs(req: Request, res: Response): Promise<void> {
  const limit = Math.min(200, Number(req.query.limit ?? 50));
  const logs = await ActivityLog.find().sort({ createdAt: -1 }).limit(limit).lean();
  res.json({ success: true, data: logs });
}

async function buildAdminSettingsPayload() {
  const [settings, smtpCfg] = await Promise.all([
    Setting.findOne({ key: 'global' }).lean(),
    resolveSmtpConfig(),
  ]);

  return {
    ...(settings ?? {}),
    smtp: {
      host: smtpCfg.host,
      port: smtpCfg.port,
      secure: smtpCfg.secure,
      user: smtpCfg.user,
      from: smtpCfg.from,
      hasPassword: smtpCfg.hasPassword,
      configured: smtpCfg.configured,
      loginOtpEnabled: smtpCfg.loginOtpEnabled,
      source: smtpCfg.source,
    },
  };
}

export async function adminGetSettings(_req: Request, res: Response): Promise<void> {
  const payload = await buildAdminSettingsPayload();
  res.json({ success: true, data: payload });
}

export async function adminUpdateSettings(req: Request, res: Response): Promise<void> {
  const input = adminSettingsUpdateSchema.parse(req.body);
  const safeUpdate: Record<string, unknown> = {};

  const scalarKeys = [
    'siteName',
    'tagline',
    'logoUrl',
    'faviconUrl',
    'primaryColor',
    'secondaryColor',
    'accentColor',
    'contactEmail',
    'contactPhone',
    'helplineNote',
    'address',
    'footerDescription',
    'copyrightText',
    'developerCredit',
    'socialLinks',
    'maintenanceMode',
    'maintenanceMessage',
  ] as const;

  for (const key of scalarKeys) {
    if (input[key] !== undefined) {
      safeUpdate[key] = input[key];
    }
  }

  if (input.smtp) {
    if (input.smtp.host !== undefined) safeUpdate.smtpHost = input.smtp.host;
    if (input.smtp.port !== undefined) safeUpdate.smtpPort = input.smtp.port;
    if (input.smtp.secure !== undefined) safeUpdate.smtpSecure = input.smtp.secure;
    if (input.smtp.user !== undefined) safeUpdate.smtpUser = input.smtp.user;
    if (input.smtp.from !== undefined) {
      safeUpdate.smtpFrom = input.smtp.from || 'Ijtema India <no-reply@ijtema.in>';
    }
    if (input.smtp.loginOtpEnabled !== undefined) {
      safeUpdate.loginOtpEnabled = input.smtp.loginOtpEnabled;
    }
    if (input.smtp.clearPassword) {
      safeUpdate.smtpPassEncrypted = '';
    } else if (input.smtp.pass && input.smtp.pass.trim() !== '') {
      safeUpdate.smtpPassEncrypted = encryptSecret(input.smtp.pass);
    }
  }

  const updated = await Setting.findOneAndUpdate(
    { key: 'global' },
    { $set: safeUpdate },
    { new: true, upsert: true },
  );

  await recordActivityLog({
    req,
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorEmail: req.user!.email,
    action: 'settings.update',
    entityType: 'Setting',
    entityId: String(updated._id),
    summary: input.smtp ? 'Updated website and SMTP email settings' : 'Updated global website settings',
  });

  const payload = await buildAdminSettingsPayload();
  res.json({ success: true, data: payload });
}

export async function adminSendTestEmail(req: Request, res: Response): Promise<void> {
  const input = testEmailSchema.parse(req.body);
  const current = await resolveSmtpConfig();

  const host = input.host?.trim() || current.host;
  const port = input.port ?? current.port ?? 587;
  const secure = input.secure ?? current.secure ?? port === 465;
  const user = input.user?.trim() || current.user;
  const pass = input.pass && input.pass.trim() !== '' ? input.pass : current.pass;
  const from = input.from?.trim() || current.from || 'Ijtema India <no-reply@ijtema.in>';

  if (!host || !user || !pass) {
    throw new AppError(
      400,
      'Enter SMTP Host, Username, and Password (or save them first) before sending a test email.',
      'SMTP_INCOMPLETE',
    );
  }

  try {
    await sendMailWithExplicitConfig({
      host,
      port,
      secure,
      user,
      pass,
      from,
      to: input.to,
      subject: 'Ijtema India SMTP Test Email',
      text: `Assalamu Alaikum,\n\nYour SMTP configuration (${from}) is working properly and ready for Login Email OTP.\n`,
    });
  } catch (err) {
    throw new AppError(
      400,
      `SMTP connection failed: ${(err as Error).message}`,
      'SMTP_TEST_FAILED',
    );
  }

  res.json({
    success: true,
    message: `Test email sent from ${from} to ${input.to}`,
    data: { sent: true },
  });
}
