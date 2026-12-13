import type { Request, Response } from 'express';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import {
  APP_TIMEZONE,
  contactEnquirySchema,
  visitorVisitSchema,
  volunteerApplySchema,
  type LifecycleStatus,
} from '@ijtema/shared';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { buildTransactionalEmailHtml, sendMail } from '../config/mailer.js';
import {
  Announcement,
  BlogPost,
  ContactEnquiry,
  District,
  EventCategory,
  FAQ,
  HomepageSection,
  IjtemaEvent,
  Media,
  Menu,
  Page,
  PageDailyStat,
  Setting,
  State,
  VisitorSession,
  VolunteerApplication,
} from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { createAdminNotification } from '../utils/audit.js';
import { serializeEvent } from '../utils/eventSerializer.js';

dayjs.extend(utc);
dayjs.extend(timezone);

function basePublishedFilter() {
  return {
    publicationStatus: 'published',
    $or: [{ deletedAt: null }, { deletedAt: { $exists: false } }],
  };
}

async function resolveStateId(stateParam?: string): Promise<string | null> {
  if (!stateParam) return null;
  if (/^[0-9a-fA-F]{24}$/.test(stateParam)) return stateParam;
  const doc = await State.findOne({ slug: stateParam.toLowerCase() }).lean();
  return doc ? String(doc._id) : null;
}

async function resolveDistrictId(districtParam?: string): Promise<string | null> {
  if (!districtParam) return null;
  if (/^[0-9a-fA-F]{24}$/.test(districtParam)) return districtParam;
  const doc = await District.findOne({ slug: districtParam.toLowerCase() }).lean();
  return doc ? String(doc._id) : null;
}

async function resolveCategoryId(catParam?: string): Promise<string | null> {
  if (!catParam) return null;
  if (/^[0-9a-fA-F]{24}$/.test(catParam)) return catParam;
  const doc = await EventCategory.findOne({ slug: catParam.toLowerCase() }).lean();
  return doc ? String(doc._id) : null;
}

function sortMenuItems<T extends { items?: Array<{ order?: number }> } | null>(menu: T): T {
  if (!menu || !Array.isArray(menu.items)) return menu;
  return {
    ...menu,
    items: [...menu.items].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
  };
}

export async function getHome(_req: Request, res: Response): Promise<void> {
  const now = new Date();
  const [
    settings,
    sections,
    announcements,
    publishedEvents,
    states,
    categories,
    headerMenu,
    footerQuickMenu,
    footerLegalMenu,
    blogs,
  ] = await Promise.all([
    Setting.findOne({ key: 'global' }).lean(),
    HomepageSection.find().sort({ order: 1 }).lean(),
    Announcement.find({
      isPublished: true,
      $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
    })
      .populate('event', 'title slug')
      .populate('state', 'name slug')
      .sort({ isUrgent: -1, publishedAt: -1 })
      .limit(10)
      .lean(),
    IjtemaEvent.find(basePublishedFilter())
      .populate('category', 'name slug translations')
      .populate('state', 'name slug code type translations')
      .populate('district', 'name slug translations')
      .populate('city', 'name slug')
      .sort({ startDateTime: 1 })
      .lean(),
    State.find({ isActive: true }).sort({ name: 1 }).lean(),
    EventCategory.find({ isActive: true }).sort({ name: 1 }).lean(),
    Menu.findOne({ location: 'header' }).lean(),
    Menu.findOne({ location: 'footer_quick' }).lean(),
    Menu.findOne({ location: 'footer_legal' }).lean(),
    BlogPost.find({ isPublished: true }).sort({ isFeatured: -1, publishedAt: -1 }).limit(3).lean(),
  ]);

  const serialized = publishedEvents.map((e) =>
    serializeEvent(e, { publicOnly: true, now }),
  );

  const ongoingEvents = serialized.filter(
    (e) => e.computedStatus.lifecycleStatus === 'ongoing',
  );

  const upcomingEvents = serialized
    .filter(
      (e) =>
        e.computedStatus.lifecycleStatus === 'upcoming' ||
        e.computedStatus.lifecycleStatus === 'starting_today',
    )
    .sort(
      (a, b) =>
        new Date(a.startDateTime as string | Date).getTime() -
        new Date(b.startDateTime as string | Date).getTime(),
    );

  const stateCounts = new Map<
    string,
    { upcomingCount: number; ongoingCount: number; completedCount: number }
  >();
  for (const ev of serialized) {
    const stateObj = ev.state as unknown as { _id?: unknown };
    const stId = String(stateObj?._id ?? ev.state);
    const current = stateCounts.get(stId) ?? {
      upcomingCount: 0,
      ongoingCount: 0,
      completedCount: 0,
    };
    const lc = ev.computedStatus.lifecycleStatus;
    if (lc === 'ongoing') current.ongoingCount += 1;
    else if (lc === 'upcoming' || lc === 'starting_today') current.upcomingCount += 1;
    else if (lc === 'completed') current.completedCount += 1;
    stateCounts.set(stId, current);
  }

  const enrichedStates = states.map((s) => ({
    ...s,
    ...(stateCounts.get(String(s._id)) ?? {
      upcomingCount: 0,
      ongoingCount: 0,
      completedCount: 0,
    }),
  }));

  res.json({
    success: true,
    data: {
      settings,
      sections,
      announcements,
      ongoingEvents,
      upcomingEvents: upcomingEvents.slice(0, 9),
      states: enrichedStates,
      categories,
      blogs,
      menus: {
        header: sortMenuItems(headerMenu),
        footer_quick: sortMenuItems(footerQuickMenu),
        footer_legal: sortMenuItems(footerLegalMenu),
      },
    },
    meta: {
      serverTimeUtc: now.toISOString(),
      timezone: APP_TIMEZONE,
    },
  });
}

export async function listEvents(req: Request, res: Response): Promise<void> {
  const now = new Date();
  const {
    q,
    state,
    district,
    category,
    status,
    dateFrom,
    dateTo,
    sort = 'date_asc',
    page = '1',
    limit = '12',
  } = req.query as Record<string, string | undefined>;

  const filter: Record<string, unknown> = basePublishedFilter();

  if (q && q.trim()) {
    const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$and = [
      {
        $or: [
          { title: regex },
          { summary: regex },
          { venueName: regex },
          { venueAddress: regex },
          { organizerName: regex },
        ],
      },
    ];
  }

  if (state) {
    const stateId = await resolveStateId(state);
    if (!stateId) {
      res.json({
        success: true,
        data: [],
        meta: { page: 1, limit: 12, total: 0, totalPages: 0, serverTimeUtc: now.toISOString() },
      });
      return;
    }
    filter.state = stateId;
  }

  if (district) {
    const districtId = await resolveDistrictId(district);
    if (!districtId) {
      res.json({
        success: true,
        data: [],
        meta: { page: 1, limit: 12, total: 0, totalPages: 0, serverTimeUtc: now.toISOString() },
      });
      return;
    }
    filter.district = districtId;
  }

  if (category) {
    const catId = await resolveCategoryId(category);
    if (catId) filter.category = catId;
  }

  if (dateFrom || dateTo) {
    const range: Record<string, Date> = {};
    if (dateFrom) {
      range.$gte = dayjs.tz(dateFrom, APP_TIMEZONE).startOf('day').toDate();
    }
    if (dateTo) {
      range.$lte = dayjs.tz(dateTo, APP_TIMEZONE).endOf('day').toDate();
    }
    filter.startDateTime = range;
  }

  const rawEvents = await IjtemaEvent.find(filter)
    .populate('category', 'name slug translations')
    .populate('state', 'name slug code type translations')
    .populate('district', 'name slug translations')
    .populate('city', 'name slug')
    .lean();

  let serialized = rawEvents.map((e) => serializeEvent(e, { publicOnly: true, now }));

  if (status && status !== 'all') {
    const normalizedStatus = status.toLowerCase();
    serialized = serialized.filter((ev) => {
      const lc = ev.computedStatus.lifecycleStatus;
      if (normalizedStatus === 'upcoming') {
        return lc === 'upcoming' || lc === 'starting_today';
      }
      return lc === (normalizedStatus as LifecycleStatus);
    });
  }

  serialized.sort((a, b) => {
    const aStart = new Date(a.startDateTime as string | Date).getTime();
    const bStart = new Date(b.startDateTime as string | Date).getTime();
    if (sort === 'date_desc') return bStart - aStart;
    if (sort === 'priority') {
      const prioDiff = Number(b.displayPriority ?? 0) - Number(a.displayPriority ?? 0);
      return prioDiff !== 0 ? prioDiff : aStart - bStart;
    }
    return aStart - bStart;
  });

  const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 12));
  const total = serialized.length;
  const totalPages = Math.max(1, Math.ceil(total / limitNum));
  const paged = serialized.slice((pageNum - 1) * limitNum, pageNum * limitNum);

  res.json({
    success: true,
    data: paged,
    meta: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages,
      serverTimeUtc: now.toISOString(),
      timezone: APP_TIMEZONE,
    },
  });
}

export async function listOngoingEvents(req: Request, res: Response): Promise<void> {
  req.query.status = 'ongoing';
  req.query.limit = req.query.limit ?? '20';
  await listEvents(req, res);
}

export async function listUpcomingEvents(req: Request, res: Response): Promise<void> {
  req.query.status = 'upcoming';
  req.query.sort = req.query.sort ?? 'date_asc';
  await listEvents(req, res);
}

export async function listCompletedEvents(req: Request, res: Response): Promise<void> {
  req.query.status = 'completed';
  req.query.sort = req.query.sort ?? 'date_desc';
  await listEvents(req, res);
}

export async function getEventBySlug(req: Request, res: Response): Promise<void> {
  const slug = String(req.params.slug ?? '').toLowerCase();
  const now = new Date();
  const event = await IjtemaEvent.findOne({
    slug,
    ...basePublishedFilter(),
  })
    .populate('category', 'name slug translations')
    .populate('state', 'name slug code type translations')
    .populate('district', 'name slug translations')
    .populate('city', 'name slug')
    .populate('venue')
    .lean();

  if (!event) {
    throw new AppError(404, 'Ijtema event not found', 'EVENT_NOT_FOUND');
  }

  const announcements = await Announcement.find({
    event: event._id,
    isPublished: true,
    $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
  })
    .sort({ isUrgent: -1, publishedAt: -1 })
    .lean();

  res.json({
    success: true,
    data: {
      ...serializeEvent(event, { publicOnly: true, now }),
      announcements,
    },
    meta: {
      serverTimeUtc: now.toISOString(),
      timezone: APP_TIMEZONE,
    },
  });
}

export async function getEventSchedule(req: Request, res: Response): Promise<void> {
  const event = await IjtemaEvent.findOne({
    slug: String(req.params.slug ?? '').toLowerCase(),
    ...basePublishedFilter(),
  })
    .select('title slug startDateTime endDateTime overrideStatus schedules')
    .lean();

  if (!event) {
    throw new AppError(404, 'Ijtema event not found', 'EVENT_NOT_FOUND');
  }

  const serialized = serializeEvent(event, { publicOnly: true });
  res.json({
    success: true,
    data: {
      schedules: event.schedules ?? [],
      computedStatus: serialized.computedStatus,
    },
  });
}

export async function getEventAnnouncements(req: Request, res: Response): Promise<void> {
  const event = await IjtemaEvent.findOne({
    slug: String(req.params.slug ?? '').toLowerCase(),
    ...basePublishedFilter(),
  })
    .select('_id')
    .lean();

  if (!event) {
    throw new AppError(404, 'Ijtema event not found', 'EVENT_NOT_FOUND');
  }

  const now = new Date();
  const announcements = await Announcement.find({
    event: event._id,
    isPublished: true,
    $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
  })
    .sort({ isUrgent: -1, publishedAt: -1 })
    .lean();

  res.json({ success: true, data: announcements });
}

export async function listStates(_req: Request, res: Response): Promise<void> {
  const now = new Date();
  const [states, publishedEvents] = await Promise.all([
    State.find({ isActive: true }).sort({ name: 1 }).lean(),
    IjtemaEvent.find(basePublishedFilter())
      .select('state startDateTime endDateTime overrideStatus')
      .lean(),
  ]);

  const counts = new Map<
    string,
    { upcomingCount: number; ongoingCount: number; completedCount: number }
  >();

  for (const ev of publishedEvents) {
    const serialized = serializeEvent(ev, { publicOnly: true, now });
    const stId = String(ev.state);
    const entry = counts.get(stId) ?? {
      upcomingCount: 0,
      ongoingCount: 0,
      completedCount: 0,
    };
    const lc = serialized.computedStatus.lifecycleStatus;
    if (lc === 'ongoing') entry.ongoingCount += 1;
    else if (lc === 'upcoming' || lc === 'starting_today') entry.upcomingCount += 1;
    else if (lc === 'completed') entry.completedCount += 1;
    counts.set(stId, entry);
  }

  res.json({
    success: true,
    data: states.map((s) => ({
      ...s,
      ...(counts.get(String(s._id)) ?? {
        upcomingCount: 0,
        ongoingCount: 0,
        completedCount: 0,
      }),
    })),
  });
}

export async function getStateBySlug(req: Request, res: Response): Promise<void> {
  const state = await State.findOne({
    slug: String(req.params.slug ?? '').toLowerCase(),
    isActive: true,
  }).lean();
  if (!state) {
    throw new AppError(404, 'State not found', 'NOT_FOUND');
  }

  const now = new Date();
  const [districts, events] = await Promise.all([
    District.find({ state: state._id, isActive: true }).sort({ name: 1 }).lean(),
    IjtemaEvent.find({ state: state._id, ...basePublishedFilter() })
      .populate('category', 'name slug translations')
      .populate('state', 'name slug code translations')
      .populate('district', 'name slug translations')
      .sort({ startDateTime: 1 })
      .lean(),
  ]);

  res.json({
    success: true,
    data: {
      state,
      districts,
      events: events.map((e) => serializeEvent(e, { publicOnly: true, now })),
    },
  });
}

export async function listStateDistricts(req: Request, res: Response): Promise<void> {
  const stateId = await resolveStateId(String(req.params.slug ?? ''));
  if (!stateId) {
    throw new AppError(404, 'State not found', 'NOT_FOUND');
  }

  const now = new Date();
  const [districts, events] = await Promise.all([
    District.find({ state: stateId, isActive: true })
      .populate('state', 'name slug code')
      .sort({ name: 1 })
      .lean(),
    IjtemaEvent.find({ state: stateId, ...basePublishedFilter() })
      .select('district startDateTime endDateTime overrideStatus')
      .lean(),
  ]);

  const counts = new Map<string, { upcomingCount: number; ongoingCount: number }>();
  for (const ev of events) {
    const serialized = serializeEvent(ev, { publicOnly: true, now });
    const dId = String(ev.district);
    const entry = counts.get(dId) ?? { upcomingCount: 0, ongoingCount: 0 };
    const lc = serialized.computedStatus.lifecycleStatus;
    if (lc === 'ongoing') entry.ongoingCount += 1;
    else if (lc === 'upcoming' || lc === 'starting_today') entry.upcomingCount += 1;
    counts.set(dId, entry);
  }

  res.json({
    success: true,
    data: districts.map((d) => ({
      ...d,
      ...(counts.get(String(d._id)) ?? { upcomingCount: 0, ongoingCount: 0 }),
    })),
  });
}

export async function listAllDistricts(_req: Request, res: Response): Promise<void> {
  const now = new Date();
  const [districts, events] = await Promise.all([
    District.find({ isActive: true })
      .populate('state', 'name slug code')
      .sort({ name: 1 })
      .lean(),
    IjtemaEvent.find(basePublishedFilter())
      .select('district startDateTime endDateTime overrideStatus')
      .lean(),
  ]);

  const counts = new Map<string, { upcomingCount: number; ongoingCount: number }>();
  for (const ev of events) {
    const serialized = serializeEvent(ev, { publicOnly: true, now });
    const dId = String(ev.district);
    const entry = counts.get(dId) ?? { upcomingCount: 0, ongoingCount: 0 };
    const lc = serialized.computedStatus.lifecycleStatus;
    if (lc === 'ongoing') entry.ongoingCount += 1;
    else if (lc === 'upcoming' || lc === 'starting_today') entry.upcomingCount += 1;
    counts.set(dId, entry);
  }

  res.json({
    success: true,
    data: districts.map((d) => ({
      ...d,
      ...(counts.get(String(d._id)) ?? { upcomingCount: 0, ongoingCount: 0 }),
    })),
  });
}

export async function getDistrictEvents(req: Request, res: Response): Promise<void> {
  const district = await District.findOne({
    slug: String(req.params.slug ?? '').toLowerCase(),
    isActive: true,
  })
    .populate('state', 'name slug code translations')
    .lean();

  if (!district) {
    throw new AppError(404, 'District not found', 'NOT_FOUND');
  }

  const now = new Date();
  const events = await IjtemaEvent.find({
    district: district._id,
    ...basePublishedFilter(),
  })
    .populate('category', 'name slug translations')
    .populate('state', 'name slug code translations')
    .populate('district', 'name slug translations')
    .sort({ startDateTime: 1 })
    .lean();

  res.json({
    success: true,
    data: {
      district,
      events: events.map((e) => serializeEvent(e, { publicOnly: true, now })),
    },
  });
}

export async function listCategories(_req: Request, res: Response): Promise<void> {
  const categories = await EventCategory.find({ isActive: true }).sort({ name: 1 }).lean();
  res.json({ success: true, data: categories });
}

export async function getCalendar(req: Request, res: Response): Promise<void> {
  const nowIst = dayjs().tz(APP_TIMEZONE);
  const year = Number(req.query.year ?? nowIst.year());
  const month = Number(req.query.month ?? nowIst.month() + 1); // 1-12

  const startOfMonth = dayjs
    .tz(`${year}-${String(month).padStart(2, '0')}-01`, APP_TIMEZONE)
    .startOf('month')
    .toDate();
  const endOfMonth = dayjs(startOfMonth).tz(APP_TIMEZONE).endOf('month').toDate();

  const events = await IjtemaEvent.find({
    ...basePublishedFilter(),
    startDateTime: { $lte: endOfMonth },
    endDateTime: { $gte: startOfMonth },
  })
    .populate('category', 'name slug translations')
    .populate('state', 'name slug code translations')
    .populate('district', 'name slug translations')
    .sort({ startDateTime: 1 })
    .lean();

  res.json({
    success: true,
    data: {
      year,
      month,
      events: events.map((e) => serializeEvent(e, { publicOnly: true })),
    },
  });
}

export async function listAnnouncements(req: Request, res: Response): Promise<void> {
  const now = new Date();
  const filter: Record<string, unknown> = {
    isPublished: true,
    $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
  };
  if (req.query.type) filter.type = req.query.type;
  if (req.query.state) {
    const stId = await resolveStateId(String(req.query.state));
    if (stId) filter.state = stId;
  }

  const announcements = await Announcement.find(filter)
    .populate('event', 'title slug')
    .populate('state', 'name slug')
    .sort({ isUrgent: -1, publishedAt: -1 })
    .lean();

  res.json({ success: true, data: announcements });
}

export async function getGallery(_req: Request, res: Response): Promise<void> {
  const [mediaItems, events] = await Promise.all([
    Media.find({ kind: { $in: ['image', 'poster'] } })
      .populate('event', 'title slug')
      .sort({ createdAt: -1 })
      .lean(),
    IjtemaEvent.find({
      ...basePublishedFilter(),
      'galleryImages.0': { $exists: true },
    })
      .select('title slug state district galleryImages')
      .populate('state', 'name slug')
      .populate('district', 'name slug')
      .lean(),
  ]);

  res.json({
    success: true,
    data: {
      mediaItems,
      eventGalleries: events,
    },
  });
}

export async function getPageBySlug(req: Request, res: Response): Promise<void> {
  const page = await Page.findOne({
    slug: String(req.params.slug ?? '').toLowerCase(),
    isPublished: true,
  }).lean();

  if (!page) {
    throw new AppError(404, 'Page not found', 'PAGE_NOT_FOUND');
  }
  res.json({ success: true, data: page });
}

export async function getMenuByLocation(req: Request, res: Response): Promise<void> {
  const menu = await Menu.findOne({ location: req.params.location }).lean();
  res.json({
    success: true,
    data: sortMenuItems(menu) ?? { location: req.params.location, items: [] },
  });
}

export async function listFaqs(_req: Request, res: Response): Promise<void> {
  const faqs = await FAQ.find({ isPublished: true }).sort({ order: 1, createdAt: 1 }).lean();
  res.json({ success: true, data: faqs });
}

export async function listBlogs(req: Request, res: Response): Promise<void> {
  const filter: Record<string, unknown> = { isPublished: true };
  if (req.query.category) {
    filter.category = String(req.query.category);
  }
  if (req.query.q) {
    const q = String(req.query.q).trim();
    if (q) {
      filter.$or = [
        { title: { $regex: q, $options: 'i' } },
        { excerpt: { $regex: q, $options: 'i' } },
        { category: { $regex: q, $options: 'i' } },
      ];
    }
  }
  const blogs = await BlogPost.find(filter)
    .sort({ isFeatured: -1, publishedAt: -1 })
    .lean();
  res.json({ success: true, data: blogs });
}

export async function getBlogBySlug(req: Request, res: Response): Promise<void> {
  const blog = await BlogPost.findOne({
    slug: String(req.params.slug ?? '').toLowerCase(),
    isPublished: true,
  }).lean();
  if (!blog) {
    throw new AppError(404, 'Blog post not found', 'BLOG_NOT_FOUND');
  }
  res.json({ success: true, data: blog });
}

export async function getPublicSettings(_req: Request, res: Response): Promise<void> {
  const settings = await Setting.findOne({ key: 'global' }).lean();
  res.json({ success: true, data: settings });
}

export async function submitContactEnquiry(req: Request, res: Response): Promise<void> {
  const input = contactEnquirySchema.parse(req.body);
  const enquiry = await ContactEnquiry.create({
    name: input.name,
    email: input.email,
    phone: input.phone || undefined,
    state: input.state || undefined,
    subject: input.subject,
    message: input.message,
    event: input.eventId || null,
  });

  await createAdminNotification({
    title: 'New Contact Enquiry',
    message: `${input.name}: ${input.subject}`,
    type: 'enquiry',
    link: '/enquiries',
  });

  const settings = await Setting.findOne({ key: 'global' }).lean();
  if (settings?.contactEmail) {
    await sendMail({
      to: settings.contactEmail,
      subject: `[Ijtema India Enquiry] ${input.subject}`,
      text: `From: ${input.name} (${input.email})\nPhone: ${input.phone || 'N/A'}\nState: ${input.state || 'N/A'}\n\n${input.message}`,
    });
  }

  res.status(201).json({
    success: true,
    data: { _id: enquiry._id },
    message: 'Your enquiry has been received. Our team will review it shortly.',
  });
}

export async function submitVolunteerApplication(req: Request, res: Response): Promise<void> {
  const input = volunteerApplySchema.parse(req.body);

  const stateDoc = /^[0-9a-fA-F]{24}$/.test(input.stateId)
    ? await State.findById(input.stateId).lean()
    : await State.findOne({ slug: input.stateId.toLowerCase() }).lean();
  if (!stateDoc) {
    throw new AppError(400, 'Selected state does not exist', 'INVALID_STATE');
  }

  let districtDoc: { _id: unknown; name: string; state: unknown } | null = null;
  if (input.districtId) {
    districtDoc = /^[0-9a-fA-F]{24}$/.test(input.districtId)
      ? await District.findById(input.districtId).lean()
      : await District.findOne({ slug: input.districtId.toLowerCase() }).lean();
    if (!districtDoc || String(districtDoc.state) !== String(stateDoc._id)) {
      throw new AppError(400, 'Selected district does not belong to the chosen state', 'INVALID_DISTRICT');
    }
  }

  const normalizedEmail = input.email.toLowerCase();
  const existingPending = await VolunteerApplication.findOne({
    email: normalizedEmail,
    status: 'pending',
  }).lean();
  if (existingPending) {
    throw new AppError(
      409,
      'A volunteer application with this email is already pending review.',
      'VOLUNTEER_ALREADY_PENDING',
    );
  }

  const areaLabel = [districtDoc?.name, input.city, stateDoc.name].filter(Boolean).join(', ');
  const appDoc = await VolunteerApplication.create({
    name: input.name,
    email: normalizedEmail,
    phone: input.phone,
    scopeType: input.scopeType,
    state: stateDoc._id,
    stateName: stateDoc.name,
    district: districtDoc ? districtDoc._id : null,
    districtName: districtDoc?.name || undefined,
    city: input.city || undefined,
    experienceNote: input.experienceNote || undefined,
    voluntaryAcknowledged: input.voluntaryAcknowledged,
    status: 'pending',
  });

  await createAdminNotification({
    title: 'New Volunteer Application',
    message: `${input.name} offered voluntary khidmat for ${areaLabel} (${input.scopeType}-wise).`,
    type: 'enquiry',
    link: '/volunteers',
  });

  const settings = await Setting.findOne({ key: 'global' }).lean();
  const siteUrl = (env.publicSiteUrl || 'https://ijtema.in').replace(/\/$/, '');
  const scopeLabel =
    input.scopeType === 'state' ? 'State-wise Coordinator' : 'District-wise Coordinator';

  // Send confirmation email to the volunteer applicant
  try {
    await sendMail({
      to: normalizedEmail,
      subject: 'Volunteer Application Received - Ijtema India Khidmat',
      text: `Assalamu Alaikum ${input.name},\n\nJazakAllahu Khayran! Your voluntary khidmat application has been received by Ijtema India.\n\nDetails Submitted:\n- Responsibility Area: ${areaLabel}\n- Scope: ${scopeLabel}\n- Mobile / WhatsApp: ${input.phone}\n- Status: Pending Review\n\nThis is a purely voluntary community service for Sawab (with no salary). Our coordination desk will review your application and contact you shortly.\n\n- Ijtema India (${siteUrl})`,
      html: buildTransactionalEmailHtml({
        title: 'Volunteer Application Received',
        greeting: `Assalamu Alaikum ${input.name},`,
        bodyLines: [
          'JazakAllahu Khayran! Thank you for completing your voluntary khidmat application on Ijtema India to help share verified Ijtema schedules and venue details.',
          'Your application is currently pending review. Our coordination desk will reach out to you on phone, WhatsApp, or email once reviewed.',
        ],
        details: [
          { label: 'Area', value: areaLabel },
          { label: 'Role Scope', value: scopeLabel },
          { label: 'Mobile / WhatsApp', value: input.phone },
          { label: 'Service Type', value: 'Voluntary Khidmat (No Salary / For Sawab)' },
          { label: 'Status', value: 'Pending Review' },
        ],
        siteUrl,
      }),
    });
  } catch (err) {
    logger.warn({ err, to: normalizedEmail }, 'Failed to send volunteer confirmation email to user');
  }

  if (settings?.contactEmail) {
    try {
      await sendMail({
        to: settings.contactEmail,
        subject: `[Ijtema India Volunteer] ${input.name} (${areaLabel})`,
        text: `New voluntary khidmat application received.\n\nName: ${input.name}\nEmail: ${normalizedEmail}\nPhone/WhatsApp: ${input.phone}\nScope: ${input.scopeType}-wise\nState: ${stateDoc.name}\nDistrict: ${districtDoc?.name || 'Not selected'}\nCity/Town: ${input.city || 'N/A'}\n\nNotes:\n${input.experienceNote || 'N/A'}\n`,
      });
    } catch (err) {
      logger.warn({ err, to: settings.contactEmail }, 'Failed to send admin volunteer notification email');
    }
  }

  res.status(201).json({
    success: true,
    data: { _id: appDoc._id, status: appDoc.status },
    message:
      'JazakAllahu Khayran! Your volunteer application has been completed and a confirmation email has been sent to you.',
  });
}

function detectDeviceType(userAgent: string): 'mobile' | 'tablet' | 'desktop' {
  const ua = userAgent.toLowerCase();
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)) return 'tablet';
  if (/mobi|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) return 'mobile';
  return 'desktop';
}

export async function trackVisitorVisit(req: Request, res: Response): Promise<void> {
  const input = visitorVisitSchema.parse(req.body);
  const now = new Date();
  const dateKey = dayjs(now).tz(APP_TIMEZONE).format('YYYY-MM-DD');
  const normalizedPath = input.path.split(/[?#]/)[0]?.slice(0, 200) || '/';
  const deviceType = detectDeviceType(String(req.headers['user-agent'] ?? ''));

  const sessionOp = VisitorSession.findOneAndUpdate(
    { visitorId: input.visitorId, dateKey },
    {
      $set: {
        lastPath: normalizedPath,
        deviceType,
        lastSeenAt: now,
      },
      $setOnInsert: {
        firstSeenAt: now,
      },
      $inc: {
        pageViews: input.isPageView ? 1 : 0,
      },
    },
    { upsert: true, new: true },
  );

  if (input.isPageView) {
    await Promise.all([
      sessionOp,
      PageDailyStat.findOneAndUpdate(
        { dateKey, path: normalizedPath },
        { $inc: { views: 1 } },
        { upsert: true, new: true },
      ),
    ]);
  } else {
    await sessionOp;
  }

  res.json({ success: true, data: { tracked: true } });
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function getSitemapXml(_req: Request, res: Response): Promise<void> {
  const baseUrl = env.publicSiteUrl.replace(/\/$/, '');
  const [events, states, districts, pages, blogs] = await Promise.all([
    IjtemaEvent.find(basePublishedFilter())
      .populate('state', 'slug')
      .populate('district', 'slug')
      .select('slug state district updatedAt')
      .lean(),
    State.find({ isActive: true }).select('slug updatedAt').lean(),
    District.find({ isActive: true }).select('slug updatedAt').lean(),
    Page.find({ isPublished: true }).select('slug updatedAt').lean(),
    BlogPost.find({ isPublished: true }).select('slug updatedAt').lean(),
  ]);

  const staticPaths: Array<{ path: string; changefreq: string; priority: string }> = [
    { path: '/', changefreq: 'hourly', priority: '1.0' },
    { path: '/ijtema', changefreq: 'hourly', priority: '0.9' },
    { path: '/states', changefreq: 'daily', priority: '0.85' },
    { path: '/districts', changefreq: 'daily', priority: '0.8' },
    { path: '/calendar', changefreq: 'daily', priority: '0.85' },
    { path: '/announcements', changefreq: 'hourly', priority: '0.85' },
    { path: '/blog', changefreq: 'daily', priority: '0.8' },
    { path: '/gallery', changefreq: 'weekly', priority: '0.7' },
    { path: '/guidelines', changefreq: 'monthly', priority: '0.7' },
    { path: '/faqs', changefreq: 'weekly', priority: '0.75' },
    { path: '/volunteer', changefreq: 'monthly', priority: '0.75' },
    { path: '/contact', changefreq: 'monthly', priority: '0.6' },
  ];

  const urls: Array<{ loc: string; lastmod?: string; changefreq: string; priority: string }> =
    staticPaths.map((p) => ({
      loc: `${baseUrl}${p.path}`,
      changefreq: p.changefreq,
      priority: p.priority,
    }));

  for (const st of states) {
    urls.push({
      loc: `${baseUrl}/states/${st.slug}`,
      lastmod: (st as { updatedAt?: Date }).updatedAt?.toISOString(),
      changefreq: 'daily',
      priority: '0.85',
    });
  }

  for (const dist of districts) {
    urls.push({
      loc: `${baseUrl}/districts/${dist.slug}`,
      lastmod: (dist as { updatedAt?: Date }).updatedAt?.toISOString(),
      changefreq: 'daily',
      priority: '0.8',
    });
  }

  for (const ev of events) {
    const stSlug = (ev.state as unknown as { slug?: string })?.slug ?? 'india';
    const dtSlug = (ev.district as unknown as { slug?: string })?.slug ?? 'district';
    urls.push({
      loc: `${baseUrl}/ijtema/${stSlug}/${dtSlug}/${ev.slug}`,
      lastmod: (ev as { updatedAt?: Date }).updatedAt?.toISOString(),
      changefreq: 'daily',
      priority: '0.9',
    });
  }

  for (const pg of pages) {
    urls.push({
      loc: `${baseUrl}/pages/${pg.slug}`,
      lastmod: (pg as { updatedAt?: Date }).updatedAt?.toISOString(),
      changefreq: 'monthly',
      priority: '0.65',
    });
  }

  for (const b of blogs) {
    urls.push({
      loc: `${baseUrl}/blog/${b.slug}`,
      lastmod: (b as { updatedAt?: Date }).updatedAt?.toISOString(),
      changefreq: 'weekly',
      priority: '0.8',
    });
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map(
      (u) =>
        `  <url><loc>${escapeXml(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}<changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`,
    )
    .join('\n')}\n</urlset>`;

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.send(xml);
}

export function getRobotsTxt(_req: Request, res: Response): void {
  const baseUrl = env.publicSiteUrl.replace(/\/$/, '');
  const txt = [
    'User-agent: *',
    'Content-Signal: search=yes, ai-input=yes, ai-train=no',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /api/',
    `Sitemap: ${baseUrl}/sitemap.xml`,
  ].join('\n');
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.send(txt);
}

export async function getLlmsTxt(_req: Request, res: Response): Promise<void> {
  const baseUrl = env.publicSiteUrl.replace(/\/$/, '');
  const now = new Date();

  const [events, states, blogs, settings] = await Promise.all([
    IjtemaEvent.find(basePublishedFilter())
      .populate('state', 'name slug')
      .populate('district', 'name slug')
      .sort({ startDateTime: 1 })
      .limit(12)
      .lean(),
    State.find({ isActive: true }).select('name slug').sort({ name: 1 }).limit(12).lean(),
    BlogPost.find({ isPublished: true }).select('title slug excerpt').sort({ publishedAt: -1 }).limit(6).lean(),
    Setting.findOne({ key: 'global' }).lean(),
  ]);

  const serializedEvents = events.map((e) => serializeEvent(e, { now }));
  const contactEmail = settings?.contactEmail || 'info@ijtema.in';
  const contactPhone = settings?.contactPhone || '+91 70691 82990';

  const lines: string[] = [
    `# ${settings?.siteName || 'Ijtema India'} (${baseUrl.replace(/^https?:\/\//, '')})`,
    '',
    `> All India Tablighi Jamaat Ijtema Information Portal providing verified dates, Indian Standard Time (IST) bayanat and dua schedules, state and district directories, venue maps, and attendee travel guides. Contact: ${contactEmail} | ${contactPhone}.`,
    '',
    '## Core Directory Pages',
    `- [Home Portal](${baseUrl}/): Live ongoing and upcoming Tablighi Jamaat Ijtema listings across India`,
    `- [All Ijtema Listings](${baseUrl}/ijtema): Search and filter all verified gatherings by state, district, or status`,
    `- [Ijtema Calendar (IST)](${baseUrl}/calendar): Monthly Indian Standard Time gathering schedule`,
    `- [Live Announcements](${baseUrl}/announcements): Venue updates, timing changes, mashwara, and transport notices`,
    `- [Browse by State & UT](${baseUrl}/states): All 36 Indian states and union territories directory`,
    `- [Browse by District](${baseUrl}/districts): District-wise Tablighi Jamaat Ijtema schedule index`,
    `- [Attendee Guides & Blog](${baseUrl}/blog): Preparation, packing, accessibility, and etiquette guides`,
    `- [Frequently Asked Questions](${baseUrl}/faqs): Timings, accommodation, wudu, food, and shuttle guidance`,
    `- [Volunteer / Khidmat Program](${baseUrl}/volunteer): Apply as an unpaid state or district volunteer coordinator to submit verified Ijtema details`,
    `- [Contact & Submit Update](${baseUrl}/contact): Reach the information desk or submit an Ijtema update`,
    '',
  ];

  if (serializedEvents.length > 0) {
    lines.push('## Featured & Upcoming Tablighi Jamaat Ijtema Gatherings');
    for (const ev of serializedEvents) {
      const stSlug = typeof ev.state === 'object' ? ev.state.slug : 'india';
      const dtSlug = typeof ev.district === 'object' ? ev.district.slug : 'district';
      const stName = typeof ev.state === 'object' ? ev.state.name : '';
      lines.push(
        `- [${ev.title}](${baseUrl}/ijtema/${stSlug}/${dtSlug}/${ev.slug}): ${ev.computedStatus.lifecycleStatus.toUpperCase()} in ${ev.venueName}${stName ? `, ${stName}` : ''} (${ev.summary})`,
      );
    }
    lines.push('');
  }

  if (states.length > 0) {
    lines.push('## State Directories');
    for (const st of states) {
      lines.push(`- [${st.name} Ijtema](${baseUrl}/states/${st.slug}): State gatherings and district schedules in ${st.name}`);
    }
    lines.push('');
  }

  if (blogs.length > 0) {
    lines.push('## Attendee Guides & Articles');
    for (const post of blogs) {
      lines.push(`- [${post.title}](${baseUrl}/blog/${post.slug}): ${post.excerpt}`);
    }
    lines.push('');
  }

  lines.push('## Machine-Readable Endpoints');
  lines.push(`- [Markdown Content Negotiation](${baseUrl}/): Send Accept: text/markdown on any page URL`);
  lines.push(`- [MCP Server Card](${baseUrl}/.well-known/mcp/server-card.json): SEP-1649 agent capability discovery`);
  lines.push(`- [Public REST API OpenAPI](${baseUrl}/api/v1/openapi.json): Full OpenAPI 3.0.3 schema`);
  lines.push(`- [XML Sitemap](${baseUrl}/sitemap.xml): Complete canonical URL index`);

  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.send(lines.join('\n'));
}

export function getMcpServerCard(_req: Request, res: Response): void {
  const baseUrl = env.publicSiteUrl.replace(/\/$/, '');
  const card = {
    $schema: 'https://modelcontextprotocol.io/schemas/server-card.json',
    name: 'ijtema-india',
    version: '1.0.0',
    serverInfo: {
      name: 'ijtema-india',
      title: 'Ijtema India - Tablighi Jamaat Ijtema Portal',
      version: '1.0.0',
    },
    description:
      'All India Tablighi Jamaat Ijtema information portal providing verified dates, Indian Standard Time (IST) bayanat and dua schedules, state and district directories, announcements, and attendee guides.',
    endpointUrl: `${baseUrl}/api/v1`,
    transport: {
      type: 'streamable-http',
      endpoint: `${baseUrl}/api/v1`,
    },
    documentationUrl: `${baseUrl}/llms.txt`,
    contact: {
      email: 'info@ijtema.in',
      url: `${baseUrl}/contact`,
    },
    capabilities: {
      tools: { listChanged: false },
      resources: { subscribe: false, listChanged: false },
      prompts: { listChanged: false },
    },
    tools: [
      {
        name: 'search_ijtema',
        description:
          'Search published Tablighi Jamaat Ijtema gatherings across India by keyword, state slug, district slug, or status (ongoing, upcoming, completed).',
        inputSchema: {
          type: 'object',
          properties: {
            q: { type: 'string', description: 'City, venue, or event title search term' },
            state: { type: 'string', description: 'Indian state slug (e.g. gujarat, maharashtra)' },
            status: { type: 'string', enum: ['ongoing', 'upcoming', 'completed'] },
          },
        },
      },
      {
        name: 'list_states_ijtema',
        description: 'List all 36 Indian states and union territories with ongoing and upcoming event counts.',
        inputSchema: { type: 'object', properties: {} },
      },
      {
        name: 'get_ijtema_schedule',
        description: 'Get full venue details, facilities, and IST programme schedule for an Ijtema event by slug.',
        inputSchema: {
          type: 'object',
          required: ['slug'],
          properties: { slug: { type: 'string', description: 'Event slug' } },
        },
      },
      {
        name: 'get_ijtema_announcements',
        description: 'Retrieve published venue, timing, and mashwara announcements.',
        inputSchema: { type: 'object', properties: {} },
      },
    ],
    resources: [
      { uri: `${baseUrl}/llms.txt`, name: 'llms.txt', mimeType: 'text/plain' },
      { uri: `${baseUrl}/api/v1/home`, name: 'Portal Home Data', mimeType: 'application/json' },
      { uri: `${baseUrl}/api/v1/openapi.json`, name: 'OpenAPI 3.0.3 Spec', mimeType: 'application/json' },
      { uri: `${baseUrl}/sitemap.xml`, name: 'XML Sitemap', mimeType: 'application/xml' },
    ],
  };

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.json(card);
}
