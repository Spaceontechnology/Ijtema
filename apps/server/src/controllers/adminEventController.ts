import type { Request, Response } from 'express';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import { APP_TIMEZONE, eventUpsertSchema } from '@ijtema/shared';
import {
  ActivityLog,
  Announcement,
  District,
  IjtemaEvent,
  Notification,
  PageDailyStat,
  State,
  User,
  VisitorSession,
  type IRole,
} from '../models/index.js';

dayjs.extend(utc);
dayjs.extend(timezone);
import {
  assertCanAccessEvent,
  assertCanWriteStateDistrict,
  buildEventScopeFilter,
} from '../middleware/auth.js';
import { AppError } from '../utils/AppError.js';
import { createAdminNotification, recordActivityLog } from '../utils/audit.js';
import { serializeEvent, syncNormalizedEventChildren } from '../utils/eventSerializer.js';
import { slugify } from '../utils/slugify.js';

async function validateGeographyHierarchy(stateId: string, districtId: string) {
  const [state, district] = await Promise.all([
    State.findById(stateId).lean(),
    District.findById(districtId).lean(),
  ]);
  if (!state) {
    throw new AppError(400, 'Selected state does not exist', 'INVALID_STATE');
  }
  if (!district) {
    throw new AppError(400, 'Selected district does not exist', 'INVALID_DISTRICT');
  }
  if (String(district.state) !== String(state._id)) {
    throw new AppError(
      400,
      'Selected district does not belong to the selected state',
      'INVALID_GEOGRAPHY_COMBINATION',
    );
  }
}

async function generateUniqueSlug(baseTitle: string, excludeId?: string): Promise<string> {
  const base = slugify(baseTitle) || 'ijtema-event';
  let candidate = base;
  let counter = 1;
  while (true) {
    const existing = await IjtemaEvent.findOne({
      slug: candidate,
      ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    })
      .select('_id')
      .lean();
    if (!existing) return candidate;
    counter += 1;
    candidate = `${base}-${counter}`;
  }
}

export async function getDashboard(req: Request, res: Response): Promise<void> {
  const now = new Date();
  const fiveMinutesAgo = new Date(now.getTime() - 5 * 60 * 1000);
  const todayIst = dayjs(now).tz(APP_TIMEZONE);
  const todayKey = todayIst.format('YYYY-MM-DD');
  const last7Keys = Array.from({ length: 7 }, (_, idx) =>
    todayIst.subtract(6 - idx, 'day').format('YYYY-MM-DD'),
  );
  const scope = buildEventScopeFilter(req.user!);

  const [
    allScopedEvents,
    activeStatesCount,
    activeDistrictsCount,
    recentAnnouncements,
    recentActivity,
    unreadNotifications,
    activeVisitorsNow,
    activeVisitorsRaw,
    todaySessions,
    recentSessions7d,
    totalPageViewsAgg,
    topPagesRaw,
    activeAdminsRaw,
  ] = await Promise.all([
    IjtemaEvent.find({
      ...scope,
      $or: [{ deletedAt: null }, { deletedAt: { $exists: false } }],
    })
      .populate('state', 'name slug')
      .populate('district', 'name slug')
      .lean(),
    State.countDocuments({ isActive: true }),
    District.countDocuments({ isActive: true }),
    Announcement.find()
      .populate('event', 'title slug')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
    ActivityLog.find().sort({ createdAt: -1 }).limit(10).lean(),
    Notification.countDocuments({ isRead: false }),
    VisitorSession.countDocuments({ lastSeenAt: { $gte: fiveMinutesAgo } }),
    VisitorSession.find({ lastSeenAt: { $gte: fiveMinutesAgo } })
      .select('visitorId lastPath deviceType pageViews lastSeenAt')
      .sort({ lastSeenAt: -1 })
      .limit(15)
      .lean(),
    VisitorSession.find({ dateKey: todayKey }).select('pageViews deviceType').lean(),
    VisitorSession.find({ dateKey: { $in: last7Keys } }).select('dateKey pageViews').lean(),
    PageDailyStat.aggregate([{ $group: { _id: null, total: { $sum: '$views' } } }]),
    PageDailyStat.find({ dateKey: todayKey }).sort({ views: -1 }).limit(6).lean(),
    User.find({ isActive: true, lastActiveAt: { $gte: fiveMinutesAgo } })
      .select('+refreshTokens name email role lastActiveAt')
      .populate('role', 'name slug')
      .sort({ lastActiveAt: -1 })
      .limit(12)
      .lean(),
  ]);

  const serialized = allScopedEvents.map((e) => serializeEvent(e, { now }));

  let upcoming = 0;
  let ongoing = 0;
  let completed = 0;
  let postponedOrCancelled = 0;
  let pendingApprovals = 0;
  let drafts = 0;

  for (const ev of serialized) {
    if (ev.publicationStatus === 'pending_approval') pendingApprovals += 1;
    if (ev.publicationStatus === 'draft') drafts += 1;
    const lc = ev.computedStatus.lifecycleStatus;
    if (lc === 'upcoming' || lc === 'starting_today') upcoming += 1;
    else if (lc === 'ongoing') ongoing += 1;
    else if (lc === 'completed') completed += 1;
    else if (lc === 'postponed' || lc === 'cancelled') postponedOrCancelled += 1;
  }

  const deviceBreakdown = { mobile: 0, desktop: 0, tablet: 0 };
  let todayPageViews = 0;
  for (const sess of todaySessions) {
    todayPageViews += sess.pageViews ?? 0;
    if (sess.deviceType === 'mobile') deviceBreakdown.mobile += 1;
    else if (sess.deviceType === 'tablet') deviceBreakdown.tablet += 1;
    else deviceBreakdown.desktop += 1;
  }

  const trendMap = new Map<string, { uniqueVisitors: number; pageViews: number }>(
    last7Keys.map((k) => [k, { uniqueVisitors: 0, pageViews: 0 }]),
  );
  for (const sess of recentSessions7d) {
    const entry = trendMap.get(sess.dateKey);
    if (entry) {
      entry.uniqueVisitors += 1;
      entry.pageViews += sess.pageViews ?? 0;
    }
  }

  const totalPageViews = Number(totalPageViewsAgg?.[0]?.total ?? todayPageViews);

  const activeAdminsNow = activeAdminsRaw.map((u) => {
    const role = u.role as unknown as IRole | undefined;
    const activeSessions = Array.isArray(u.refreshTokens)
      ? u.refreshTokens.filter((t) => new Date(t.expiresAt) > now).length
      : 0;
    return {
      _id: String(u._id),
      name: u.name,
      email: u.email,
      roleName: role?.name ?? 'Admin',
      lastActiveAt: u.lastActiveAt ? new Date(u.lastActiveAt).toISOString() : now.toISOString(),
      activeSessions,
    };
  });

  res.json({
    success: true,
    data: {
      counts: {
        totalEvents: serialized.length,
        upcomingEvents: upcoming,
        ongoingEvents: ongoing,
        completedEvents: completed,
        postponedOrCancelled,
        pendingApprovals,
        drafts,
        activeStates: activeStatesCount,
        activeDistricts: activeDistrictsCount,
        unreadNotifications,
      },
      visitorStats: {
        activeVisitorsNow,
        todayUniqueVisitors: todaySessions.length,
        todayPageViews,
        totalPageViews,
        deviceBreakdown,
        topPages: topPagesRaw.map((p) => ({ path: p.path, views: p.views })),
        dailyTrend: last7Keys.map((date) => ({
          date,
          uniqueVisitors: trendMap.get(date)?.uniqueVisitors ?? 0,
          pageViews: trendMap.get(date)?.pageViews ?? 0,
        })),
        activeVisitorsList: activeVisitorsRaw.map((v) => ({
          visitorTag: `Visitor-${String(v.visitorId).slice(-6)}`,
          lastPath: v.lastPath || '/',
          deviceType: v.deviceType || 'desktop',
          pageViews: v.pageViews ?? 1,
          lastSeenAt: v.lastSeenAt ? new Date(v.lastSeenAt).toISOString() : now.toISOString(),
        })),
      },
      activeAdminsNow,
      pendingApprovalList: serialized
        .filter((e) => e.publicationStatus === 'pending_approval')
        .slice(0, 5),
      recentAnnouncements,
      recentActivity,
    },
  });
}

export async function listAdminEvents(req: Request, res: Response): Promise<void> {
  const now = new Date();
  const {
    publicationStatus,
    lifecycle,
    includeDeleted,
    q,
    state,
    district,
    page = '1',
    limit = '20',
  } = req.query as Record<string, string | undefined>;

  const scope = buildEventScopeFilter(req.user!);
  const filter: Record<string, unknown> = { ...scope };

  if (includeDeleted === 'true') {
    filter.deletedAt = { $ne: null };
  } else {
    filter.$or = [{ deletedAt: null }, { deletedAt: { $exists: false } }];
  }

  if (publicationStatus && publicationStatus !== 'all') {
    filter.publicationStatus = publicationStatus;
  }
  if (state) filter.state = state;
  if (district) filter.district = district;

  if (q && q.trim()) {
    const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$and = [
      {
        $or: [{ title: regex }, { venueName: regex }, { organizerName: regex }],
      },
    ];
  }

  const events = await IjtemaEvent.find(filter)
    .populate('category', 'name slug')
    .populate('state', 'name slug code')
    .populate('district', 'name slug')
    .populate('createdBy', 'name email')
    .sort({ updatedAt: -1 })
    .lean();

  let serialized = events.map((e) => serializeEvent(e, { now }));

  if (lifecycle && lifecycle !== 'all') {
    serialized = serialized.filter((ev) => {
      const lc = ev.computedStatus.lifecycleStatus;
      if (lifecycle === 'upcoming') {
        return lc === 'upcoming' || lc === 'starting_today';
      }
      return lc === lifecycle;
    });
  }

  const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 20));
  const total = serialized.length;
  const paged = serialized.slice((pageNum - 1) * limitNum, pageNum * limitNum);

  res.json({
    success: true,
    data: paged,
    meta: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    },
  });
}

export async function getAdminEvent(req: Request, res: Response): Promise<void> {
  const event = await IjtemaEvent.findById(req.params.id)
    .populate('category', 'name slug')
    .populate('state', 'name slug code')
    .populate('district', 'name slug')
    .populate('city', 'name slug')
    .populate('venue');

  if (!event) {
    throw new AppError(404, 'Event not found', 'NOT_FOUND');
  }

  assertCanAccessEvent(req.user!, {
    _id: event._id,
    state: (event.state as { _id: typeof event.state })._id ?? event.state,
    district: (event.district as { _id: typeof event.district })._id ?? event.district,
    createdBy: event.createdBy,
  });

  res.json({
    success: true,
    data: serializeEvent(event),
  });
}

export async function createAdminEvent(req: Request, res: Response): Promise<void> {
  const input = eventUpsertSchema.parse(req.body);
  assertCanWriteStateDistrict(req.user!, input.state, input.district);
  await validateGeographyHierarchy(input.state, input.district);

  // Only users with events:publish can create directly as published
  let publicationStatus = input.publicationStatus;
  if (
    publicationStatus === 'published' &&
    req.user!.roleSlug !== 'super_admin' &&
    !req.user!.permissions.includes('events:publish')
  ) {
    publicationStatus = 'pending_approval';
  }

  const slug = await generateUniqueSlug(input.slug || input.title);
  const created = await IjtemaEvent.create({
    ...input,
    city: input.city || undefined,
    venue: input.venue || undefined,
    latitude: input.latitude ?? undefined,
    longitude: input.longitude ?? undefined,
    slug,
    publicationStatus,
    publishedAt: publicationStatus === 'published' ? new Date() : undefined,
    createdBy: req.user!.id,
    updatedBy: req.user!.id,
  });

  await syncNormalizedEventChildren(created);

  await recordActivityLog({
    req,
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorEmail: req.user!.email,
    action: 'event.create',
    entityType: 'IjtemaEvent',
    entityId: String(created._id),
    summary: `Created event "${created.title}" (${publicationStatus})`,
  });

  if (publicationStatus === 'pending_approval') {
    await createAdminNotification({
      title: 'Event Submitted for Approval',
      message: `${req.user!.name} submitted "${created.title}" for review.`,
      type: 'approval',
      link: `/events/${created._id}`,
    });
  }

  const populated = await IjtemaEvent.findById(created._id)
    .populate('category', 'name slug')
    .populate('state', 'name slug code')
    .populate('district', 'name slug');

  res.status(201).json({
    success: true,
    data: serializeEvent(populated!),
    message: 'Event created successfully',
  });
}

export async function updateAdminEvent(req: Request, res: Response): Promise<void> {
  const existing = await IjtemaEvent.findById(req.params.id);
  if (!existing) {
    throw new AppError(404, 'Event not found', 'NOT_FOUND');
  }

  assertCanAccessEvent(req.user!, existing);

  const mergedPayload = {
    title: existing.title,
    slug: existing.slug,
    summary: existing.summary,
    description: existing.description,
    category: String(existing.category),
    state: String(existing.state),
    district: String(existing.district),
    city: existing.city ? String(existing.city) : '',
    venue: existing.venue ? String(existing.venue) : '',
    venueName: existing.venueName,
    venueAddress: existing.venueAddress,
    latitude: existing.latitude,
    longitude: existing.longitude,
    googleMapsUrl: existing.googleMapsUrl ?? '',
    nearbyRailwayStation: existing.nearbyRailwayStation ?? '',
    nearbyBusStation: existing.nearbyBusStation ?? '',
    transportInstructions: existing.transportInstructions ?? '',
    entryExitInfo: existing.entryExitInfo ?? '',
    parkingInfo: existing.parkingInfo ?? '',
    startDateTime: existing.startDateTime.toISOString(),
    endDateTime: existing.endDateTime.toISOString(),
    organizerName: existing.organizerName,
    organizerNotes: existing.organizerNotes ?? '',
    importantInstructions: existing.importantInstructions ?? '',
    finalDua: existing.finalDua,
    schedules: existing.schedules,
    facilities: existing.facilities,
    guidelines: existing.guidelines,
    contacts: existing.contacts,
    documents: existing.documents,
    posterUrl: existing.posterUrl ?? '',
    galleryImages: existing.galleryImages,
    publicationStatus: existing.publicationStatus,
    overrideStatus: existing.overrideStatus,
    postponedReason: existing.postponedReason ?? '',
    cancelledReason: existing.cancelledReason ?? '',
    isFeatured: existing.isFeatured,
    isVerified: existing.isVerified,
    isSampleData: existing.isSampleData,
    displayPriority: existing.displayPriority,
    seo: existing.seo,
    translations: existing.translations,
    ...req.body,
  };

  const input = eventUpsertSchema.parse(mergedPayload);
  assertCanWriteStateDistrict(req.user!, input.state, input.district);
  await validateGeographyHierarchy(input.state, input.district);

  const nextSlug =
    input.slug && input.slug !== existing.slug
      ? await generateUniqueSlug(input.slug, String(existing._id))
      : existing.slug;

  if (
    input.publicationStatus === 'published' &&
    existing.publicationStatus !== 'published' &&
    req.user!.roleSlug !== 'super_admin' &&
    !req.user!.permissions.includes('events:publish')
  ) {
    throw new AppError(403, 'You do not have permission to publish events', 'FORBIDDEN');
  }

  Object.assign(existing, {
    ...input,
    city: input.city || undefined,
    venue: input.venue || undefined,
    latitude: input.latitude ?? undefined,
    longitude: input.longitude ?? undefined,
    slug: nextSlug,
    updatedBy: req.user!.id,
    ...(input.publicationStatus === 'published' && !existing.publishedAt
      ? { publishedAt: new Date() }
      : {}),
  });

  await existing.save();
  await syncNormalizedEventChildren(existing);

  await recordActivityLog({
    req,
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorEmail: req.user!.email,
    action: 'event.update',
    entityType: 'IjtemaEvent',
    entityId: String(existing._id),
    summary: `Updated event "${existing.title}"`,
  });

  const populated = await IjtemaEvent.findById(existing._id)
    .populate('category', 'name slug')
    .populate('state', 'name slug code')
    .populate('district', 'name slug');

  res.json({
    success: true,
    data: serializeEvent(populated!),
    message: 'Event updated successfully',
  });
}

export async function deleteAdminEvent(req: Request, res: Response): Promise<void> {
  const event = await IjtemaEvent.findById(req.params.id);
  if (!event) throw new AppError(404, 'Event not found', 'NOT_FOUND');

  assertCanAccessEvent(req.user!, event);
  event.deletedAt = new Date();
  event.updatedBy = req.user!.id as unknown as typeof event.updatedBy;
  await event.save();

  await recordActivityLog({
    req,
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorEmail: req.user!.email,
    action: 'event.delete',
    entityType: 'IjtemaEvent',
    entityId: String(event._id),
    summary: `Moved event "${event.title}" to trash`,
  });

  res.json({ success: true, data: { deleted: true } });
}

export async function restoreEvent(req: Request, res: Response): Promise<void> {
  const event = await IjtemaEvent.findById(req.params.id);
  if (!event) throw new AppError(404, 'Event not found', 'NOT_FOUND');

  assertCanAccessEvent(req.user!, event);
  event.deletedAt = null;
  await event.save();

  await recordActivityLog({
    req,
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorEmail: req.user!.email,
    action: 'event.restore',
    entityType: 'IjtemaEvent',
    entityId: String(event._id),
    summary: `Restored event "${event.title}"`,
  });

  res.json({ success: true, data: serializeEvent(event) });
}

export async function publishEvent(req: Request, res: Response): Promise<void> {
  const event = await IjtemaEvent.findById(req.params.id);
  if (!event) throw new AppError(404, 'Event not found', 'NOT_FOUND');
  assertCanAccessEvent(req.user!, event);

  event.publicationStatus = 'published';
  event.publishedAt = event.publishedAt ?? new Date();
  await event.save();

  await recordActivityLog({
    req,
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorEmail: req.user!.email,
    action: 'event.publish',
    entityType: 'IjtemaEvent',
    entityId: String(event._id),
    summary: `Published event "${event.title}"`,
  });

  res.json({ success: true, data: serializeEvent(event), message: 'Event published' });
}

export async function unpublishEvent(req: Request, res: Response): Promise<void> {
  const event = await IjtemaEvent.findById(req.params.id);
  if (!event) throw new AppError(404, 'Event not found', 'NOT_FOUND');
  assertCanAccessEvent(req.user!, event);

  event.publicationStatus = 'draft';
  await event.save();

  await recordActivityLog({
    req,
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorEmail: req.user!.email,
    action: 'event.unpublish',
    entityType: 'IjtemaEvent',
    entityId: String(event._id),
    summary: `Unpublished event "${event.title}" to draft`,
  });

  res.json({ success: true, data: serializeEvent(event), message: 'Event moved to draft' });
}

export async function submitEventForApproval(req: Request, res: Response): Promise<void> {
  const event = await IjtemaEvent.findById(req.params.id);
  if (!event) throw new AppError(404, 'Event not found', 'NOT_FOUND');
  assertCanAccessEvent(req.user!, event);

  event.publicationStatus = 'pending_approval';
  await event.save();

  await createAdminNotification({
    title: 'Approval Needed',
    message: `"${event.title}" is waiting for moderator approval.`,
    type: 'approval',
    link: `/events/${event._id}`,
  });

  await recordActivityLog({
    req,
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorEmail: req.user!.email,
    action: 'event.submit_approval',
    entityType: 'IjtemaEvent',
    entityId: String(event._id),
    summary: `Submitted "${event.title}" for approval`,
  });

  res.json({ success: true, data: serializeEvent(event) });
}

export async function archiveEvent(req: Request, res: Response): Promise<void> {
  const event = await IjtemaEvent.findById(req.params.id);
  if (!event) throw new AppError(404, 'Event not found', 'NOT_FOUND');
  assertCanAccessEvent(req.user!, event);

  event.publicationStatus = 'archived';
  await event.save();

  await recordActivityLog({
    req,
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorEmail: req.user!.email,
    action: 'event.archive',
    entityType: 'IjtemaEvent',
    entityId: String(event._id),
    summary: `Archived event "${event.title}"`,
  });

  res.json({ success: true, data: serializeEvent(event) });
}

export async function duplicateEvent(req: Request, res: Response): Promise<void> {
  const source = await IjtemaEvent.findById(req.params.id).lean();
  if (!source) throw new AppError(404, 'Event not found', 'NOT_FOUND');
  assertCanAccessEvent(req.user!, source);

  const {
    _id: _ignoredId,
    slug: _oldSlug,
    ...rest
  } = source as unknown as Record<string, unknown>;
  delete rest.createdAt;
  delete rest.updatedAt;
  delete rest.publishedAt;
  const newTitle = `${source.title} (Copy)`;
  const slug = await generateUniqueSlug(newTitle);

  const copy = await IjtemaEvent.create({
    ...rest,
    title: newTitle,
    slug,
    publicationStatus: 'draft',
    overrideStatus: 'none',
    isFeatured: false,
    createdBy: req.user!.id,
    updatedBy: req.user!.id,
  });

  await syncNormalizedEventChildren(copy);

  await recordActivityLog({
    req,
    actorId: req.user!.id,
    actorName: req.user!.name,
    actorEmail: req.user!.email,
    action: 'event.duplicate',
    entityType: 'IjtemaEvent',
    entityId: String(copy._id),
    summary: `Duplicated "${source.title}" into "${copy.title}"`,
  });

  res.status(201).json({ success: true, data: serializeEvent(copy) });
}
