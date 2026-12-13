import bcrypt from 'bcryptjs';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import {
  APP_TIMEZONE,
  DEFAULT_FOOTER_LEGAL_ITEMS,
  DEFAULT_FOOTER_QUICK_ITEMS,
  DEFAULT_HEADER_MENU_ITEMS,
  INDIAN_STATES_AND_UTS,
  PERMISSIONS,
  type PermissionCode,
  type RoleSlug,
} from '@ijtema/shared';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import {
  Announcement,
  BlogPost,
  City,
  District,
  EventCategory,
  FAQ,
  HomepageSection,
  IjtemaEvent,
  Media,
  Menu,
  Page,
  Permission,
  Role,
  Setting,
  State,
  User,
  Venue,
} from '../models/index.js';
import { syncNormalizedEventChildren } from '../utils/eventSerializer.js';

dayjs.extend(utc);
dayjs.extend(timezone);

const ROLE_DEFINITIONS: Array<{
  slug: RoleSlug;
  name: string;
  description: string;
  permissions: PermissionCode[];
}> = [
  {
    slug: 'super_admin',
    name: 'Super Admin',
    description: 'Full access to all states, districts, events, CMS, users, and settings.',
    permissions: [...PERMISSIONS],
  },
  {
    slug: 'state_admin',
    name: 'State Admin',
    description: 'Manage events, announcements, and venues within assigned states.',
    permissions: [
      'dashboard:view',
      'events:read',
      'events:create',
      'events:update',
      'events:publish',
      'events:approve',
      'announcements:manage',
      'media:manage',
    ],
  },
  {
    slug: 'district_admin',
    name: 'District Admin',
    description: 'Manage events and announcements within assigned districts.',
    permissions: [
      'dashboard:view',
      'events:read',
      'events:create',
      'events:update',
      'announcements:manage',
      'media:manage',
    ],
  },
  {
    slug: 'event_organizer',
    name: 'Event Organizer',
    description: 'Manage programme, facilities, and updates for assigned events.',
    permissions: ['dashboard:view', 'events:read', 'events:create', 'events:update', 'media:manage'],
  },
  {
    slug: 'content_editor',
    name: 'Content Editor',
    description: 'Manage CMS pages, homepage sections, FAQs, menus, and announcements.',
    permissions: [
      'dashboard:view',
      'events:read',
      'announcements:manage',
      'media:manage',
      'cms:manage',
      'enquiries:manage',
    ],
  },
  {
    slug: 'moderator',
    name: 'Moderator',
    description: 'Review and approve submitted Ijtema listings and announcements.',
    permissions: [
      'dashboard:view',
      'events:read',
      'events:update',
      'events:publish',
      'events:approve',
      'announcements:manage',
      'logs:view',
    ],
  },
];

const STATE_TRANSLATIONS: Record<string, { hi: string; gu: string; ur: string }> = {
  gujarat: { hi: 'गुजरात', gu: 'ગુજરાત', ur: 'گجرات' },
  maharashtra: { hi: 'महाराष्ट्र', gu: 'મહારાષ્ટ્ર', ur: 'مہاراشٹر' },
  rajasthan: { hi: 'राजस्थान', gu: 'રાજસ્થાન', ur: 'راجستھان' },
  'uttar-pradesh': { hi: 'उत्तर प्रदेश', gu: 'ઉત્તર પ્રદેશ', ur: 'اتر پردیش' },
  delhi: { hi: 'दिल्ली', gu: 'દિલ્હી', ur: 'دہلی' },
  telangana: { hi: 'तेलंगाना', gu: 'તેલંગાણા', ur: 'تلنگانہ' },
  karnataka: { hi: 'कर्नाटक', gu: 'કર્ણાટક', ur: 'کرناٹک' },
};

const BLOG_SEEDS = [
  {
    title: 'Planning Your Visit to a 3-Day State or District Ijtema',
    slug: 'planning-visit-3-day-state-or-district-ijtema',
    category: 'Travel Guidance',
    authorName: 'Ijtema India Desk',
    excerpt:
      'A straightforward pre-travel checklist covering arrival windows, railway transfers, bedding essentials, and IST schedule tracking.',
    content:
      'Attending a multi-day Tablighi Jamaat Ijtema is smoother when travel and arrival timings are confirmed ahead of time.\n\n1. Verify Official IST Dates\nAlways check the event detail page for confirmed arrival times, bayanat timings, and the Final Dua schedule in Indian Standard Time (IST).\n\n2. Plan Local Rail and Bus Transfers\nUse the Location tab on each gathering page to check nearby railway stations, state transport bus stands, and entry gate notes.\n\n3. Carry Light Essentials\nPack drinking water bottles, personal prayer mats, weather-appropriate bedding, and essential personal medicines clearly labeled.\n\nNote: Sample guide content for demonstration purposes. Always verify event-specific instructions published by local organizers.',
    coverImageUrl: '/images/card-ijtema.webp',
    isFeatured: true,
    isPublished: true,
    daysAgo: 6,
  },
  {
    title: 'Accessibility Tips for Senior Citizens and Elderly Visitors',
    slug: 'accessibility-tips-senior-citizens-elderly-visitors',
    category: 'Accessibility',
    authorName: 'Accessibility Coordinator',
    excerpt:
      'How elderly attendees and families can review senior seating zones, medical desks, and closer parking drop-offs before travelling.',
    content:
      'Ijtema India is designed so elderly family members and local coordinators can easily review accessible facilities prior to departure.\n\n1. Inspect Confirmed Venue Facilities\nOpen the Facilities tab on any listing to verify wheelchair paths, dedicated wudu areas, and on-site medical assistance availability.\n\n2. Coordinate Drop-Off Timing\nArrive before peak congestion windows and use authorized drop-off lanes close to designated senior sections.\n\n3. Save Emergency Organizer Contacts\nNote the authorized public help desk contact listed on the Contact tab of the event page before setting out.\n\nNote: Sample guide content for demonstration purposes.',
    coverImageUrl: '/images/card-courtyard.webp',
    isFeatured: true,
    isPublished: true,
    daysAgo: 5,
  },
  {
    title: 'Water, Wudu, and Gathering Grounds Preparedness',
    slug: 'water-wudu-and-gathering-grounds-preparedness',
    category: 'Preparation',
    authorName: 'Portal Editorial Desk',
    excerpt:
      'Practical pointers for keeping grounds clean, staying hydrated, and locating food stalls and lost-and-found desks.',
    content:
      'Large district and state gatherings run comfortably when attendees stay aware of the venue map and utility zones.\n\n1. Locate Wudu and Drinking Water Points Early\nUpon arriving at the ground, identify the nearest wudu enclosures and filtered drinking water stations.\n\n2. Keep Personal Identification Handy\nElderly visitors traveling in groups should carry a small card with their group coordinator phone number and tent sector.\n\n3. Monitor Official Announcements\nCheck the Announcements section on the portal for weather advisories, gate updates, or departure transport adjustments.\n\nNote: Sample guide content for demonstration purposes.',
    coverImageUrl: '/images/card-dome.webp',
    isFeatured: true,
    isPublished: true,
    daysAgo: 4,
  },
  {
    title: 'Complete Packing Guide for a 3-Day Tablighi Jamaat Ijtema',
    slug: 'complete-packing-guide-3-day-tablighi-ijtema',
    category: 'Preparation',
    authorName: 'Jamaat Desk Coordinator',
    excerpt:
      'Essential checklist for bedding, modest clothing, wudu footwear, power banks, and weather gear for 3-day gatherings.',
    content:
      'Packing light while covering essential comfort keeps your focus on bayanat, taleem, and ibadat throughout the 3-day gathering.\n\n1. Bedding and Sleeping Mat\nCarry a lightweight chatai or foldable mat, clean cotton sheet, and a compact shawl suited to night temperatures.\n\n2. Hydration and Hygiene Kit\nKeep a reusable steel or BPA-free bottle, miswak, soap strip, and quick-dry towel in a small shoulder bag.\n\n3. Group Coordination Details\nWrite your local halqa or masjid contact details on your luggage tag to simplify tent and sector check-in.\n\nNote: Sample guide content for demonstration purposes.',
    coverImageUrl: '/images/card-ijtema.webp',
    isFeatured: false,
    isPublished: true,
    daysAgo: 3,
  },
  {
    title: 'Understanding Tablighi Jamaat Ijtema Bayaan, Mashwara, and Final Dua Timings',
    slug: 'understanding-ijtema-bayaan-mashwara-final-dua-timings',
    category: 'Programme Guide',
    authorName: 'Ijtema India Editorial Team',
    excerpt:
      'How daily prayer blocks, morning taleem, afternoon bayanat, nikah ceremonies, and concluding Dua follow Indian Standard Time.',
    content:
      'Every state and district Tablighi Jamaat Ijtema organizes its daily schedule cleanly around the five daily salah timings.\n\n1. Fajr to Zohr Sessions\nMorning hours typically include Fajr bayan, light breakfast intervals, halqa-wise taleem, and mashwara guidance.\n\n2. Asr, Maghrib, and Isha Bayanat\nMajor public bayanat take place after Asr and Maghrib, allowing incoming jamaats from neighboring districts to settle in.\n\n3. Concluding Dua & Jamaat Tashkeel\nThe final day concludes with special guidance, tashkeel announcements, and the Final Dua (Akheer Dua) followed by orderly departure.\n\nNote: Sample guide content for demonstration purposes.',
    coverImageUrl: '/images/card-courtyard.webp',
    isFeatured: true,
    isPublished: true,
    daysAgo: 2,
  },
  {
    title: 'Ijtema Campus Etiquette, Cleanliness, and Shuttle Tips',
    slug: 'ijtema-campus-etiquette-cleanliness-shuttle-tips',
    category: 'Attendee Etiquette',
    authorName: 'Volunteer Coordination Desk',
    excerpt:
      'Simple ways attendees support khidmat teams with waste bins, silent prayer zones, and calm railway station dispersal.',
    content:
      'Smooth coordination across hundreds of thousands of attendees depends on collective discipline and respect for khidmat volunteers.\n\n1. Keep Walkways Clear\nDo not leave luggage or footwear in emergency lanes or wudu entry corridors.\n\n2. Follow Volunteer Dispersal Routes\nAfter the Final Dua, allow elderly visitors and outstation buses priority clearance and use designated shuttle pickup stands.\n\n3. Use Marked Waste Points\nDispose of cups and food wrappers only in bin stations placed around each dining zone.\n\nNote: Sample guide content for demonstration purposes.',
    coverImageUrl: '/images/card-dome.webp',
    isFeatured: false,
    isPublished: true,
    daysAgo: 1,
  },
];

interface GujaratDec2026ScheduleItem {
  name: string;
  slug: string;
  cityName: string;
  citySlug: string;
  startDay: number;
  endDay: number;
  tr: { hi: string; gu: string; ur: string };
}

const GUJARAT_DEC_2026_SCHEDULE: GujaratDec2026ScheduleItem[] = [
  {
    name: 'Banaskantha',
    slug: 'banaskantha',
    cityName: 'Palanpur',
    citySlug: 'palanpur',
    startDay: 13,
    endDay: 15,
    tr: { hi: 'बनासकांठा', gu: 'બનાસકાંઠા', ur: 'بناسکانٹھا' },
  },
  {
    name: 'Sabarkantha',
    slug: 'sabarkantha',
    cityName: 'Himatnagar',
    citySlug: 'himatnagar',
    startDay: 15,
    endDay: 17,
    tr: { hi: 'साबरकांठा', gu: 'સાબરકાંઠા', ur: 'سابرکانٹھا' },
  },
  {
    name: 'Surendranagar',
    slug: 'surendranagar',
    cityName: 'Surendranagar City',
    citySlug: 'surendranagar-city',
    startDay: 17,
    endDay: 19,
    tr: { hi: 'सुरेन्द्रनगर', gu: 'સુરેન્દ્રનગર', ur: 'سریندرنگر' },
  },
  {
    name: 'Kachchh',
    slug: 'kachchh',
    cityName: 'Bhuj',
    citySlug: 'bhuj',
    startDay: 19,
    endDay: 21,
    tr: { hi: 'कच्छ', gu: 'કચ્છ', ur: 'کچھ' },
  },
  {
    name: 'Jamnagar',
    slug: 'jamnagar',
    cityName: 'Jamnagar City',
    citySlug: 'jamnagar-city',
    startDay: 21,
    endDay: 23,
    tr: { hi: 'जामनगर', gu: 'જામનગર', ur: 'جامنگر' },
  },
  {
    name: 'Junagadh',
    slug: 'junagadh',
    cityName: 'Junagadh City',
    citySlug: 'junagadh-city',
    startDay: 23,
    endDay: 25,
    tr: { hi: 'जूनागढ़', gu: 'જુનાગઢ', ur: 'جوناگڑھ' },
  },
  {
    name: 'Amreli',
    slug: 'amreli',
    cityName: 'Amreli City',
    citySlug: 'amreli-city',
    startDay: 25,
    endDay: 27,
    tr: { hi: 'अमरेली', gu: 'અમરેલી', ur: 'امریلی' },
  },
  {
    name: 'Bhavnagar',
    slug: 'bhavnagar',
    cityName: 'Bhavnagar City',
    citySlug: 'bhavnagar-city',
    startDay: 27,
    endDay: 29,
    tr: { hi: 'भावनगर', gu: 'ભાવનગર', ur: 'بھاونگر' },
  },
  {
    name: 'Ahmedabad',
    slug: 'ahmedabad',
    cityName: 'Ahmedabad City',
    citySlug: 'ahmedabad-city',
    startDay: 29,
    endDay: 31,
    tr: { hi: 'अहमदाबाद', gu: 'અમદાવાદ', ur: 'احمد آباد' },
  },
];

export async function syncGujaratDecember2026Schedule(force = false): Promise<void> {
  const SYNC_KEY = 'gujarat-dec-2026-v2';
  if (!force) {
    const existingSetting = await Setting.findOne({ key: 'global' })
      .select('+syncedScheduleKeys')
      .lean();
    if (existingSetting?.syncedScheduleKeys?.includes(SYNC_KEY)) {
      return;
    }
  }

  const [gujaratState, districtCategory, adminUser] = await Promise.all([
    State.findOne({ slug: 'gujarat' }).lean(),
    EventCategory.findOne({ slug: 'district-ijtema' }).lean(),
    User.findOne({ isActive: true }).sort({ createdAt: 1 }).lean(),
  ]);

  if (!gujaratState || !districtCategory || !adminUser) {
    return;
  }

  for (const item of GUJARAT_DEC_2026_SCHEDULE) {
    const districtDoc = await District.findOneAndUpdate(
      { slug: item.slug },
      {
        $setOnInsert: {
          name: item.name,
          slug: item.slug,
          state: gujaratState._id,
          isActive: true,
          translations: { en: item.name, ...item.tr },
        },
      },
      { upsert: true, new: true },
    );

    const cityDoc = await City.findOneAndUpdate(
      { slug: item.citySlug },
      {
        $setOnInsert: {
          name: item.cityName,
          slug: item.citySlug,
          state: gujaratState._id,
          district: districtDoc._id,
          isActive: true,
        },
      },
      { upsert: true, new: true },
    );

    const sDay = String(item.startDay).padStart(2, '0');
    const mDay = String(item.startDay + 1).padStart(2, '0');
    const eDay = String(item.endDay).padStart(2, '0');

    const startDate = dayjs.tz(`2026-12-${sDay} 15:00`, 'YYYY-MM-DD HH:mm', APP_TIMEZONE).toDate();
    const endDate = dayjs.tz(`2026-12-${eDay} 14:00`, 'YYYY-MM-DD HH:mm', APP_TIMEZONE).toDate();
    const eventSlug = `${item.slug}-district-ijtema-dec-2026`;

    const existingEvent = await IjtemaEvent.findOne({ slug: eventSlug }).lean();
    if (existingEvent?.deletedAt && !force) {
      continue;
    }

    const payload = {
      title: `${item.name} District Ijtema`,
      slug: eventSlug,
      summary: `3-day District Ijtema in ${item.name}, Gujarat (${item.startDay} to ${item.endDay} December 2026, starting 3:00 PM IST and concluding 2:00 PM IST).`,
      description: `3-day Tablighi Jamaat District Ijtema in ${item.name} District, Gujarat (${item.tr.gu}). Gathering begins on ${item.startDay} December 2026 at 3:00 PM IST, with Final Dua at approximately 12:00 PM IST and concluding departure up to 2:00 PM IST on ${item.endDay} December 2026.`,
      category: districtCategory._id,
      state: gujaratState._id,
      district: districtDoc._id,
      city: cityDoc._id,
      venueName: `${item.name} District Ijtema Ground`,
      venueAddress: `${item.name} District, Gujarat`,
      startDateTime: startDate,
      endDateTime: endDate,
      organizerName: `${item.name} District Organizing Committee`,
      importantInstructions:
        'Gathering starts at 3:00 PM IST on Day 1. Final Dua is at approximately 12:00 PM IST on Day 3, concluding by 2:00 PM IST. Exact local ground directions may be confirmed with the district coordination desk.',
      finalDua: {
        available: true,
        date: `2026-12-${eDay}`,
        time: 'Approx. 12:00 PM IST',
        instructions: `Final Dua at approximately 12:00 PM IST on ${item.endDay} December 2026, followed by orderly departure up to 2:00 PM IST.`,
      },
      schedules: [
        {
          dayNumber: 1,
          date: `2026-12-${sDay}`,
          startTime: '15:00',
          endTime: '21:30',
          title: 'Arrival, Opening Bayan & Evening Sessions',
          category: 'arrival',
          description: `Ijtema commences at 3:00 PM IST in ${item.name} District.`,
        },
        {
          dayNumber: 2,
          date: `2026-12-${mDay}`,
          startTime: '05:30',
          endTime: '21:30',
          title: 'Morning Taleem, Mashwara & Full Day Bayanat',
          category: 'bayan',
          description: 'Full-day spiritual discourses, taleem circles, and prayer blocks.',
        },
        {
          dayNumber: 3,
          date: `2026-12-${eDay}`,
          startTime: '05:30',
          endTime: '11:45',
          title: 'Morning Taleem, Mashwara & Concluding Bayan',
          category: 'bayan',
          description: 'Morning guidance and preparation prior to the Final Dua.',
        },
        {
          dayNumber: 3,
          date: `2026-12-${eDay}`,
          startTime: '12:00',
          endTime: '14:00',
          title: 'Final Dua (Approx. 12:00 PM IST) & Dispersal',
          category: 'dua',
          description: 'Collective Final Dua at approximately 12:00 PM IST, followed by departure up to 2:00 PM IST.',
          isFinalDua: true,
        },
      ],
      facilities: [
        { key: 'drinking_water', label: 'Drinking Water', available: true },
        { key: 'wudu', label: 'Wudu Facilities', available: true },
        { key: 'toilets', label: 'Sanitation & Toilets', available: true },
        { key: 'accommodation', label: 'Attendee Tents', available: true },
      ],
      publicationStatus: 'published' as const,
      overrideStatus: 'none' as const,
      isFeatured: item.slug === 'banaskantha' || item.slug === 'ahmedabad',
      isVerified: true,
      isSampleData: false,
      displayPriority: 95 - item.startDay,
      publishedAt: new Date(),
      deletedAt: null,
      translations: {
        en: {
          title: `${item.name} District Ijtema`,
          summary: `3-day District Ijtema in ${item.name}, Gujarat (${item.startDay}-${item.endDay} Dec 2026, 3:00 PM to 2:00 PM IST).`,
        },
        hi: {
          title: `${item.tr.hi} जिला इज्तिमा`,
          summary: `${item.tr.hi}, गुजरात में 3 दिवसीय जिला इज्तिमा (${item.startDay} दिसंबर दोपहर 3:00 बजे से ${item.endDay} दिसंबर दोपहर 2:00 बजे तक)।`,
        },
        gu: {
          title: `${item.tr.gu} જિલ્લા ઇજ્તેમા`,
          summary: `${item.tr.gu}, ગુજરાત ખાતે ૩ દિવસીય જિલ્લા ઇજ્તેમા (${item.startDay} ડિસેમ્બર બપોરે ૩:૦૦ વાગ્યાથી ${item.endDay} ડિસેમ્બર બપોરે ૨:૦૦ વાગ્યા સુધી).`,
        },
        ur: {
          title: `${item.tr.ur} ضلعی اجتماع`,
          summary: `${item.tr.ur}، گجرات میں 3 روزہ ضلعی اجتماع (${item.startDay} دسمبر سہ پہر 3:00 بجے تا ${item.endDay} دسمبر دوپہر 2:00 بجے)۔`,
        },
      },
      createdBy: adminUser._id,
    };

    const doc = existingEvent
      ? await IjtemaEvent.findByIdAndUpdate(
          existingEvent._id,
          force
            ? payload
            : {
                $set: {
                  title: payload.title,
                  description: payload.description,
                  importantInstructions: payload.importantInstructions,
                  finalDua: payload.finalDua,
                  schedules: payload.schedules,
                  translations: payload.translations,
                },
              },
          { new: true },
        )
      : await IjtemaEvent.create(payload);
    if (doc) {
      await syncNormalizedEventChildren(doc);
    }
  }

  await Setting.findOneAndUpdate(
    { key: 'global' },
    { $addToSet: { syncedScheduleKeys: SYNC_KEY } },
    { upsert: true },
  );
}

export async function syncDefaultMenuAndBlogs(): Promise<void> {
  const headerMenu = await Menu.findOne({ location: 'header' });
  if (!headerMenu) {
    await Menu.create({
      name: 'Primary Header Navigation',
      location: 'header',
      isCustomized: false,
      items: DEFAULT_HEADER_MENU_ITEMS,
    });
  } else if (!headerMenu.isCustomized) {
    const defaultHrefSet = new Set(DEFAULT_HEADER_MENU_ITEMS.map((i) => i.href));
    const currentHrefs = [...headerMenu.items]
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .map((i) => i.href);
    const hasOnlyDefaultLinks =
      currentHrefs.length === DEFAULT_HEADER_MENU_ITEMS.length &&
      currentHrefs.every((href) => defaultHrefSet.has(href));
    const exactMatch = currentHrefs.every(
      (href, idx) => href === DEFAULT_HEADER_MENU_ITEMS[idx].href,
    );
    if (hasOnlyDefaultLinks && !exactMatch) {
      headerMenu.items = DEFAULT_HEADER_MENU_ITEMS;
      await headerMenu.save();
    }
  }

  const blogCount = await BlogPost.countDocuments();
  if (blogCount <= 3) {
    for (const { daysAgo, ...post } of BLOG_SEEDS) {
      await BlogPost.findOneAndUpdate(
        { slug: post.slug },
        {
          $setOnInsert: {
            ...post,
            publishedAt: new Date(Date.now() - 86400_000 * daysAgo),
          },
        },
        { upsert: true, new: true },
      );
    }
  }
}

export async function ensureSeeded(force = false): Promise<void> {
  const existingEvents = await IjtemaEvent.countDocuments();
  const existingUsers = await User.countDocuments();
  if (!force && existingEvents > 0 && existingUsers > 0) {
    return;
  }

  logger.info('Seeding Ijtema India database...');

  // 1. Permissions
  const permDocs = [];
  for (const code of PERMISSIONS) {
    const [mod, act] = code.split(':');
    const doc = await Permission.findOneAndUpdate(
      { code },
      {
        code,
        module: mod,
        name: `${mod.charAt(0).toUpperCase() + mod.slice(1)} ${act}`,
      },
      { upsert: true, new: true },
    );
    permDocs.push(doc);
  }
  const permMap = new Map(permDocs.map((p) => [p.code, p._id]));

  // 2. Roles
  const roleMap = new Map<RoleSlug, string>();
  for (const def of ROLE_DEFINITIONS) {
    const roleDoc = await Role.findOneAndUpdate(
      { slug: def.slug },
      {
        name: def.name,
        slug: def.slug,
        description: def.description,
        permissionCodes: def.permissions,
        permissions: def.permissions.map((c) => permMap.get(c)).filter(Boolean),
        isSystem: true,
      },
      { upsert: true, new: true },
    );
    roleMap.set(def.slug, String(roleDoc._id));
  }

  // 3. States & Union Territories (all 36)
  const stateMap = new Map<string, string>();
  for (const st of INDIAN_STATES_AND_UTS) {
    const tr = STATE_TRANSLATIONS[st.slug];
    const doc = await State.findOneAndUpdate(
      { slug: st.slug },
      {
        name: st.name,
        slug: st.slug,
        code: st.code,
        type: st.type,
        isActive: true,
        ...(tr ? { translations: { en: st.name, ...tr } } : { translations: { en: st.name } }),
      },
      { upsert: true, new: true },
    );
    stateMap.set(st.slug, String(doc._id));
  }

  // 4. Sample Districts & Cities
  const districtSeeds = [
    { name: 'Ahmedabad', slug: 'ahmedabad', stateSlug: 'gujarat', tr: { hi: 'अहमदाबाद', gu: 'અમદાવાદ', ur: 'احمد آباد' } },
    { name: 'Rajkot', slug: 'rajkot', stateSlug: 'gujarat', tr: { hi: 'राजकोट', gu: 'રાજકોટ', ur: 'راجکوٹ' } },
    { name: 'Surat', slug: 'surat', stateSlug: 'gujarat', tr: { hi: 'सूरत', gu: 'સુરત', ur: 'سورت' } },
    { name: 'Sabarkantha', slug: 'sabarkantha', stateSlug: 'gujarat', tr: { hi: 'साबरकांठा', gu: 'સાબરકાંઠા', ur: 'سابرکانٹھا' } },
    { name: 'Chhatrapati Sambhajinagar', slug: 'chhatrapati-sambhajinagar', stateSlug: 'maharashtra', tr: { hi: 'छत्रपति संभाजीनगर', gu: 'છત્રપતિ સંભાજીનગર', ur: 'اورنگ آباد (سمبھاجی نگر)' } },
    { name: 'Mumbai Suburban', slug: 'mumbai-suburban', stateSlug: 'maharashtra' },
    { name: 'Pune', slug: 'pune', stateSlug: 'maharashtra' },
    { name: 'Jaipur', slug: 'jaipur', stateSlug: 'rajasthan', tr: { hi: 'जयपुर', gu: 'જયપુર', ur: 'جے پور' } },
    { name: 'Ajmer', slug: 'ajmer', stateSlug: 'rajasthan' },
    { name: 'Lucknow', slug: 'lucknow', stateSlug: 'uttar-pradesh', tr: { hi: 'लखनऊ', gu: 'લખનૌ', ur: 'لکھنؤ' } },
    { name: 'Hyderabad', slug: 'hyderabad', stateSlug: 'telangana' },
    { name: 'Central Delhi', slug: 'central-delhi', stateSlug: 'delhi' },
    { name: 'Bengaluru Urban', slug: 'bengaluru-urban', stateSlug: 'karnataka' },
  ];

  const districtMap = new Map<string, string>();
  for (const d of districtSeeds) {
    const stateId = stateMap.get(d.stateSlug)!;
    const doc = await District.findOneAndUpdate(
      { slug: d.slug },
      {
        name: d.name,
        slug: d.slug,
        state: stateId,
        isActive: true,
        translations: d.tr ? { en: d.name, ...d.tr } : { en: d.name },
      },
      { upsert: true, new: true },
    );
    districtMap.set(d.slug, String(doc._id));
  }

  const citySeeds = [
    { name: 'Ahmedabad City', slug: 'ahmedabad-city', stateSlug: 'gujarat', districtSlug: 'ahmedabad' },
    { name: 'Rajkot City', slug: 'rajkot-city', stateSlug: 'gujarat', districtSlug: 'rajkot' },
    { name: 'Surat City', slug: 'surat-city', stateSlug: 'gujarat', districtSlug: 'surat' },
    { name: 'Himatnagar', slug: 'himatnagar', stateSlug: 'gujarat', districtSlug: 'sabarkantha' },
    { name: 'Aurangabad', slug: 'aurangabad', stateSlug: 'maharashtra', districtSlug: 'chhatrapati-sambhajinagar' },
    { name: 'Jaipur City', slug: 'jaipur-city', stateSlug: 'rajasthan', districtSlug: 'jaipur' },
    { name: 'Lucknow City', slug: 'lucknow-city', stateSlug: 'uttar-pradesh', districtSlug: 'lucknow' },
  ];

  const cityMap = new Map<string, string>();
  for (const c of citySeeds) {
    const doc = await City.findOneAndUpdate(
      { slug: c.slug },
      {
        name: c.name,
        slug: c.slug,
        state: stateMap.get(c.stateSlug),
        district: districtMap.get(c.districtSlug),
        isActive: true,
      },
      { upsert: true, new: true },
    );
    cityMap.set(c.slug, String(doc._id));
  }

  // 5. Venues
  const ahmedabadVenue = await Venue.findOneAndUpdate(
    { slug: 'sanand-road-ijtema-ground-sample' },
    {
      name: 'Sanand Road Open Grounds (Sample Venue)',
      slug: 'sanand-road-ijtema-ground-sample',
      address: 'Near Sarkhej-Sanand Highway, Ahmedabad, Gujarat 382210',
      state: stateMap.get('gujarat'),
      district: districtMap.get('ahmedabad'),
      city: cityMap.get('ahmedabad-city'),
      latitude: 22.9896,
      longitude: 72.4639,
      googleMapsUrl: 'https://maps.google.com/?q=22.9896,72.4639',
      nearbyRailwayStation: 'Ahmedabad Junction (Kalupur), approx. 16 km',
      nearbyBusStation: 'Sarkhej Crossroads Bus Stand, approx. 4 km',
      transportInstructions: 'Use Sarkhej Ring Road approach. Separate entry lanes marked for buses and private vehicles.',
      entryExitInfo: 'Gate 1: Pedestrian and senior citizen entry. Gate 2: Two-wheelers. Gate 3: Buses and four-wheelers.',
      parkingInfo: 'Dedicated open parking sectors A and B adjacent to Gate 3.',
      isActive: true,
    },
    { upsert: true, new: true },
  );

  // 6. Categories
  const categorySeeds = [
    { name: 'State Ijtema', slug: 'state-ijtema', description: 'State-level Ijtema gathering', tr: { hi: 'राज्य इज्तिमा', gu: 'રાજ્ય ઇજ્તેમા', ur: 'ریاستی اجتماع' } },
    { name: 'District Ijtema', slug: 'district-ijtema', description: 'District-level Ijtema gathering', tr: { hi: 'जिला इज्तिमा', gu: 'જિલ્લા ઇજ્તેમા', ur: 'ضلعی اجتماع' } },
    { name: 'Zonal Ijtema', slug: 'zonal-ijtema', description: 'Multi-district zonal gathering', tr: { hi: 'क्षेत्रीय इज्तिमा', gu: 'ઝોનલ ઇજ્તેમા', ur: 'زونل اجتماع' } },
    { name: 'City Ijtema', slug: 'city-ijtema', description: 'City-level gathering', tr: { hi: 'शहर इज्तिमा', gu: 'શહેર ઇજ્તેમા', ur: 'شہری اجتماع' } },
  ];
  const categoryMap = new Map<string, string>();
  for (const cat of categorySeeds) {
    const doc = await EventCategory.findOneAndUpdate(
      { slug: cat.slug },
      {
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        translations: { en: cat.name, ...cat.tr },
        isActive: true,
      },
      { upsert: true, new: true },
    );
    categoryMap.set(cat.slug, String(doc._id));
  }

  // 7. Super Admin & Development Demo Role Accounts
  const adminPasswordHash = await bcrypt.hash(env.adminSetupPassword, 12);
  const superAdmin = await User.findOneAndUpdate(
    { email: env.adminSetupEmail.toLowerCase() },
    {
      name: env.adminSetupName,
      email: env.adminSetupEmail.toLowerCase(),
      passwordHash: adminPasswordHash,
      role: roleMap.get('super_admin'),
      isActive: true,
    },
    { upsert: true, new: true },
  );

  if (env.nodeEnv !== 'production') {
    const demoPassHash = await bcrypt.hash('DemoRole@2026!', 10);
    await User.findOneAndUpdate(
      { email: 'gujarat.admin@ijtemaindia.org' },
      {
        name: 'Gujarat State Coordinator',
        email: 'gujarat.admin@ijtemaindia.org',
        passwordHash: demoPassHash,
        role: roleMap.get('state_admin'),
        assignedStates: [stateMap.get('gujarat')],
        isActive: true,
      },
      { upsert: true, new: true },
    );
    await User.findOneAndUpdate(
      { email: 'rajkot.admin@ijtemaindia.org' },
      {
        name: 'Rajkot District Coordinator',
        email: 'rajkot.admin@ijtemaindia.org',
        passwordHash: demoPassHash,
        role: roleMap.get('district_admin'),
        assignedStates: [stateMap.get('gujarat')],
        assignedDistricts: [districtMap.get('rajkot')],
        isActive: true,
      },
      { upsert: true, new: true },
    );
  }

  // 8. Demonstration Ijtema Events with relative IST timestamps
  const nowIst = dayjs().tz(APP_TIMEZONE);
  const currentHour = nowIst.hour();
  const slotStart = `${String(Math.max(0, currentHour - 1)).padStart(2, '0')}:00`;
  const slotEnd = `${String(Math.min(23, currentHour + 2)).padStart(2, '0')}:00`;

  const day1Date = nowIst.subtract(1, 'day').format('YYYY-MM-DD');
  const day2Date = nowIst.format('YYYY-MM-DD');
  const day3Date = nowIst.add(1, 'day').format('YYYY-MM-DD');

  const rajkotStart = nowIst.add(9, 'day').hour(8).minute(0).second(0).millisecond(0);
  const rajkotEnd = nowIst.add(11, 'day').hour(20).minute(0).second(0).millisecond(0);

  const suratStart = nowIst.add(3, 'day').hour(8).minute(30).second(0).millisecond(0);
  const suratEnd = nowIst.add(5, 'day').hour(19).minute(30).second(0).millisecond(0);

  const mahaStart = nowIst.add(18, 'day').hour(7).minute(30).second(0).millisecond(0);
  const mahaEnd = nowIst.add(21, 'day').hour(20).minute(0).second(0).millisecond(0); // 4-day event

  const rajStart = nowIst.subtract(7, 'day').hour(8).minute(0).second(0).millisecond(0);
  const rajEnd = nowIst.subtract(5, 'day').hour(20).minute(0).second(0).millisecond(0);

  const lucknowStart = nowIst.add(25, 'day').hour(8).minute(0).second(0).millisecond(0);
  const lucknowEnd = nowIst.add(27, 'day').hour(20).minute(0).second(0).millisecond(0);

  const demoEvents = [
    {
      title: 'Gujarat State Ijtema',
      slug: 'gujarat-state-ijtema-2026',
      summary:
        'Sample 3-day state-level gathering near Ahmedabad with dedicated wudu, medical, and transport guidance.',
      description:
        'Demonstration listing for the Gujarat State Ijtema near Ahmedabad. This sample record illustrates how live ongoing status, day-wise programmes, venue directions, and public facilities appear on Ijtema India.',
      category: categoryMap.get('state-ijtema'),
      state: stateMap.get('gujarat'),
      district: districtMap.get('ahmedabad'),
      city: cityMap.get('ahmedabad-city'),
      venue: ahmedabadVenue._id,
      venueName: 'Sanand Road Open Grounds (Sample)',
      venueAddress: 'Near Sarkhej-Sanand Highway, Ahmedabad, Gujarat 382210',
      latitude: 22.9896,
      longitude: 72.4639,
      googleMapsUrl: 'https://maps.google.com/?q=22.9896,72.4639',
      nearbyRailwayStation: 'Ahmedabad Junction (Kalupur), 16 km',
      nearbyBusStation: 'Sarkhej Bus Stand, 4 km',
      transportInstructions:
        'Special shuttle autos operate between Sarkhej Crossroads and Gate 1 every 15 minutes during gathering hours.',
      entryExitInfo:
        'Gate 1 reserved for pedestrians and elderly visitors. Gate 3 for buses and four-wheelers.',
      parkingInfo: 'Free organized parking in Sector A and Sector B near Gate 3.',
      startDateTime: nowIst.subtract(1, 'day').hour(8).minute(0).second(0).toDate(),
      endDateTime: nowIst.add(1, 'day').hour(20).minute(0).second(0).toDate(),
      organizerName: 'Gujarat State Organizing Desk (Sample)',
      importantInstructions:
        'This is demonstration sample data. Carry personal prayer mats, drinking water bottles, and essential medicines.',
      finalDua: {
        available: true,
        date: day3Date,
        time: '11:30 AM IST',
        instructions: 'Sample timing: Arrive in the main pandal at least 45 minutes prior.',
      },
      schedules: [
        {
          dayNumber: 1,
          date: day1Date,
          startTime: '08:00',
          endTime: '10:30',
          title: 'Arrival and Tent Allocation (Sample)',
          category: 'arrival',
          description: 'Registration desk and sector guidance for visiting jamaats.',
        },
        {
          dayNumber: 2,
          date: day2Date,
          startTime: slotStart,
          endTime: slotEnd,
          title: 'Main Gathering Session (Sample)',
          category: 'bayan',
          description: 'Demonstrates live active session highlighting during an ongoing Ijtema.',
          instructions: 'Please maintain silence inside the main enclosure.',
        },
        {
          dayNumber: 3,
          date: day3Date,
          startTime: '11:30',
          endTime: '12:30',
          title: 'Concluding Dua (Sample)',
          category: 'dua',
          description: 'Final collective supplication followed by orderly departure.',
          isFinalDua: true,
        },
      ],
      facilities: [
        { key: 'accommodation', label: 'Accommodation Tents', available: true, details: 'Sector-wise covered pandals for visiting groups.' },
        { key: 'drinking_water', label: 'Drinking Water', available: true, details: 'Filtered water points across all sectors.' },
        { key: 'wudu', label: 'Wudu Facilities', available: true, details: 'Dedicated wudu blocks near every sector.' },
        { key: 'toilets', label: 'Toilets & Sanitation', available: true, details: 'Cleaned hourly by volunteer teams.' },
        { key: 'medical', label: 'Medical Aid Camp', available: true, details: '24-hour first aid and ambulance near Gate 1.' },
        { key: 'parking', label: 'Vehicle Parking', available: true, details: 'Separate bus, car, and two-wheeler zones.' },
        { key: 'accessibility', label: 'Senior Citizen Assistance', available: true, details: 'Wheelchair assistance available at Gate 1.' },
        { key: 'lost_and_found', label: 'Lost & Found Desk', available: true, details: 'Located beside the central help desk.' },
      ],
      guidelines: [
        'Keep walkways clear for elderly visitors and medical volunteers.',
        'Park vehicles strictly inside designated Sector A/B zones.',
        'Follow volunteer directions during peak arrival and departure hours.',
      ],
      contacts: [
        {
          name: 'Central Help Desk (Sample)',
          roleCategory: 'General Enquiry',
          phone: '+91 98000 00001',
          notes: 'Demonstration placeholder number',
          isPublic: true,
        },
      ],
      documents: [
        {
          title: 'Sample Venue Layout Notice (Demo)',
          docType: 'venue_map',
          url: '/guidelines',
          mimeType: 'text/html',
        },
      ],
      publicationStatus: 'published',
      overrideStatus: 'none',
      isFeatured: true,
      isVerified: false,
      isSampleData: true,
      displayPriority: 100,
      translations: {
        en: {
          title: 'Gujarat State Ijtema',
          summary:
            'Sample 3-day state-level gathering near Ahmedabad with dedicated wudu, medical, and transport guidance.',
        },
        hi: {
          title: 'गुजरात राज्य इज्तिमा',
          summary: 'अहमदाबाद के पास 3 दिवसीय राज्य स्तरीय इज्तिमा (नमूना जानकारी)।',
        },
        gu: {
          title: 'ગુજરાત રાજ્ય ઇજ્તેમા',
          summary: 'અમદાવાદ નજીક ૩ દિવસીય રાજ્ય કક્ષાનો ઇજ્તેમા (નમૂના માહિતી).',
        },
        ur: {
          title: 'گجرات ریاستی اجتماع',
          summary: 'احمد آباد کے قریب 3 روزہ ریاستی اجتماع (نمونہ معلومات)۔',
        },
      },
      createdBy: superAdmin._id,
    },
    {
      title: 'Rajkot District Ijtema',
      slug: 'rajkot-district-ijtema-2026',
      summary: 'Sample 3-day district Ijtema gathering at Morbi Road Grounds, Rajkot.',
      description:
        'Demonstration listing for Rajkot District Ijtema showing upcoming countdown, IST timings, and district discovery.',
      category: categoryMap.get('district-ijtema'),
      state: stateMap.get('gujarat'),
      district: districtMap.get('rajkot'),
      city: cityMap.get('rajkot-city'),
      venueName: 'Morbi Road Open Ground (Sample)',
      venueAddress: 'Morbi Bypass Road, Rajkot, Gujarat 360003',
      latitude: 22.3452,
      longitude: 70.8225,
      googleMapsUrl: 'https://maps.google.com/?q=22.3452,70.8225',
      nearbyRailwayStation: 'Rajkot Junction, 8 km',
      nearbyBusStation: 'Rajkot Central Bus Station, 7 km',
      startDateTime: rajkotStart.toDate(),
      endDateTime: rajkotEnd.toDate(),
      organizerName: 'Rajkot District Committee (Sample)',
      facilities: [
        { key: 'drinking_water', label: 'Drinking Water', available: true, details: 'Water tankers near main pandal.' },
        { key: 'wudu', label: 'Wudu Facilities', available: true, details: 'Temporary wudu taps arranged.' },
        { key: 'parking', label: 'Parking', available: true, details: 'East gate open parking.' },
      ],
      guidelines: ['Arrive before Maghrib on Day 1 for smooth tent allocation.'],
      contacts: [
        {
          name: 'Rajkot Information Desk (Sample)',
          roleCategory: 'Transport & Venue',
          phone: '+91 98000 00002',
          isPublic: true,
        },
      ],
      publicationStatus: 'published',
      overrideStatus: 'none',
      isFeatured: true,
      isVerified: false,
      isSampleData: true,
      displayPriority: 90,
      translations: {
        en: { title: 'Rajkot District Ijtema' },
        hi: { title: 'राजकोट जिला इज्तिमा' },
        gu: { title: 'રાજકોટ જિલ્લા ઇજ્તેમા' },
        ur: { title: 'راجکوٹ ضلعی اجتماع' },
      },
      createdBy: superAdmin._id,
    },
    {
      title: 'Surat District Ijtema',
      slug: 'surat-district-ijtema-2026',
      summary: 'Sample 3-day district gathering in Surat with rail and bus route guidance.',
      description:
        'Demonstration listing for Surat District Ijtema. Displays accurate IST timings and nearby transit hubs.',
      category: categoryMap.get('district-ijtema'),
      state: stateMap.get('gujarat'),
      district: districtMap.get('surat'),
      city: cityMap.get('surat-city'),
      venueName: 'Kamrej Ring Road Ground (Sample)',
      venueAddress: 'NH-48 Kamrej Sector, Surat, Gujarat 394185',
      latitude: 21.2695,
      longitude: 72.9598,
      googleMapsUrl: 'https://maps.google.com/?q=21.2695,72.9598',
      nearbyRailwayStation: 'Surat Railway Station, 15 km',
      nearbyBusStation: 'Kamrej Bus Stand, 3 km',
      startDateTime: suratStart.toDate(),
      endDateTime: suratEnd.toDate(),
      organizerName: 'Surat District Desk (Sample)',
      facilities: [
        { key: 'food', label: 'Food Arrangements', available: true, details: 'Hygienic community kitchen stalls.' },
        { key: 'wudu', label: 'Wudu Facilities', available: true, details: 'Covered wudu area.' },
        { key: 'medical', label: 'Medical Camp', available: true, details: 'Basic clinic and emergency transport.' },
      ],
      publicationStatus: 'published',
      overrideStatus: 'none',
      isFeatured: false,
      isVerified: false,
      isSampleData: true,
      displayPriority: 80,
      createdBy: superAdmin._id,
    },
    {
      title: 'Maharashtra State Ijtema',
      slug: 'maharashtra-state-ijtema-2026',
      summary: 'Sample 4-day state gathering near Chhatrapati Sambhajinagar demonstrating multi-day support.',
      description:
        'Demonstration listing for the Maharashtra State Ijtema (4 days duration, proving dynamic duration calculation rather than a fixed 3-day assumption).',
      category: categoryMap.get('state-ijtema'),
      state: stateMap.get('maharashtra'),
      district: districtMap.get('chhatrapati-sambhajinagar'),
      city: cityMap.get('aurangabad'),
      venueName: 'Paithan Road Gathering Ground (Sample)',
      venueAddress: 'Paithan Highway Sector, Chhatrapati Sambhajinagar, Maharashtra 431005',
      latitude: 19.7989,
      longitude: 75.3249,
      googleMapsUrl: 'https://maps.google.com/?q=19.7989,75.3249',
      nearbyRailwayStation: 'Aurangabad Railway Station, 11 km',
      nearbyBusStation: 'Central Bus Stand (CBS), 12 km',
      startDateTime: mahaStart.toDate(),
      endDateTime: mahaEnd.toDate(),
      organizerName: 'Maharashtra State Desk (Sample)',
      facilities: [
        { key: 'accommodation', label: 'Accommodation', available: true, details: 'Zone-wise tents for state delegations.' },
        { key: 'transportation', label: 'Shuttle Transport', available: true, details: 'Coordinated pickup from station.' },
        { key: 'toilets', label: 'Sanitation', available: true, details: 'Dedicated sanitation blocks.' },
      ],
      publicationStatus: 'published',
      overrideStatus: 'none',
      isFeatured: true,
      isVerified: false,
      isSampleData: true,
      displayPriority: 85,
      translations: {
        en: { title: 'Maharashtra State Ijtema' },
        hi: { title: 'महाराष्ट्र राज्य इज्तिमा' },
        gu: { title: 'મહારાષ્ટ્ર રાજ્ય ઇજ્તેમા' },
        ur: { title: 'مہاراشٹر ریاستی اجتماع' },
      },
      createdBy: superAdmin._id,
    },
    {
      title: 'Rajasthan State Ijtema',
      slug: 'rajasthan-state-ijtema-2026',
      summary: 'Sample completed 3-day state gathering archive entry in Jaipur, Rajasthan.',
      description:
        'Demonstration completed Ijtema archive record showing how concluded gatherings move automatically to the Completed archive.',
      category: categoryMap.get('state-ijtema'),
      state: stateMap.get('rajasthan'),
      district: districtMap.get('jaipur'),
      city: cityMap.get('jaipur-city'),
      venueName: 'Delhi Road Open Grounds (Sample)',
      venueAddress: 'Amer Road Sector, Jaipur, Rajasthan 302002',
      startDateTime: rajStart.toDate(),
      endDateTime: rajEnd.toDate(),
      organizerName: 'Rajasthan State Desk (Sample)',
      publicationStatus: 'published',
      overrideStatus: 'none',
      isFeatured: false,
      isVerified: false,
      isSampleData: true,
      displayPriority: 50,
      createdBy: superAdmin._id,
    },
    {
      title: 'Lucknow Zonal Ijtema',
      slug: 'lucknow-zonal-ijtema-2026',
      summary: 'Sample postponed zonal gathering demonstrating automatic status override handling.',
      description:
        'Demonstration record showing how an authorized admin postponement overrides date-based lifecycle status calculations.',
      category: categoryMap.get('zonal-ijtema'),
      state: stateMap.get('uttar-pradesh'),
      district: districtMap.get('lucknow'),
      city: cityMap.get('lucknow-city'),
      venueName: 'Sitapur Road Ground (Sample)',
      venueAddress: 'Sitapur Road Bypass, Lucknow, Uttar Pradesh 226021',
      startDateTime: lucknowStart.toDate(),
      endDateTime: lucknowEnd.toDate(),
      organizerName: 'Lucknow Zonal Desk (Sample)',
      publicationStatus: 'published',
      overrideStatus: 'postponed',
      postponedReason: 'Sample notice: Revised dates will be published after venue clearance.',
      isFeatured: false,
      isVerified: false,
      isSampleData: true,
      displayPriority: 40,
      createdBy: superAdmin._id,
    },
  ];

  const createdEvents = [];
  for (const evData of demoEvents) {
    const doc = await IjtemaEvent.findOneAndUpdate(
      { slug: evData.slug },
      { ...evData, publishedAt: new Date(), deletedAt: null },
      { upsert: true, new: true },
    );
    await syncNormalizedEventChildren(doc);
    createdEvents.push(doc);
  }

  // 9. Sample Announcements
  const gujaratEvent = createdEvents[0];
  const announcementSeeds = [
    {
      title: 'Sample Notice: Gate 1 Reserved for Elderly and Wheelchair Visitors (Ahmedabad)',
      slug: 'sample-gate-1-elderly-ahmedabad',
      type: 'transport_update',
      content:
        'Demonstration update for Gujarat State Ijtema: Senior citizens and visitors needing wheelchair support are requested to use Gate 1 on Sarkhej-Sanand Road.',
      event: gujaratEvent._id,
      state: stateMap.get('gujarat'),
      isUrgent: true,
      isPublished: true,
      isSampleData: true,
      translations: {
        hi: {
          title: 'नमूना सूचना: गेट 1 बुजुर्गों और व्हीलचेयर यात्रियों के लिए आरक्षित',
          content: 'गुजरात राज्य इज्तिमा के लिए प्रदर्शन सूचना: वरिष्ठ नागरिक गेट 1 का उपयोग करें।',
        },
        gu: {
          title: 'નમૂના સૂચના: ગેટ ૧ વડીલો અને વ્હીલચેર મુલાકાતીઓ માટે અનામત',
          content: 'ગુજરાત રાજ્ય ઇજ્તેમા માટે નમૂના સૂચના: વડીલોને ગેટ ૧ નો ઉપયોગ કરવા વિનંતી.',
        },
        ur: {
          title: 'نمونہ اطلاع: گیٹ 1 بزرگوں اور وہیل چیئر زائرین کے لیے مخصوص',
          content: 'گجرات ریاستی اجتماع کے لیے نمونہ اطلاع: بزرگ حضرات گیٹ 1 استعمال کریں۔',
        },
      },
    },
    {
      title: 'Sample Notice: Lucknow Zonal Ijtema Postponed Pending Venue Clearance',
      slug: 'sample-lucknow-zonal-postponed',
      type: 'postponement',
      content:
        'Demonstration notice: The Lucknow Zonal Ijtema has been marked as postponed. Revised dates will be published once confirmed.',
      state: stateMap.get('uttar-pradesh'),
      isUrgent: false,
      isPublished: true,
      isSampleData: true,
    },
  ];
  for (const ann of announcementSeeds) {
    await Announcement.findOneAndUpdate({ slug: ann.slug }, ann, { upsert: true, new: true });
  }

  // 10. CMS Pages
  const pageSeeds = [
    {
      title: 'About Ijtema India',
      slug: 'about-us',
      summary: 'Purpose and scope of the All India Ijtema Information Portal.',
      isSystem: true,
      isPublished: true,
      content:
        'Ijtema India is a centralized public information portal built to help visitors, families, and elderly attendees find clear dates, Indian Standard Time (IST) schedules, venue directions, and verified announcements for Ijtema gatherings across Indian states and districts.\n\nAll listings on this development instance marked "Sample Data" are demonstration entries to showcase portal workflows.',
      translations: {
        hi: {
          title: 'इज्तिमा इंडिया के बारे में',
          content: 'इज्तिमा इंडिया पूरे भारत में होने वाले इज्तिमा की तिथियों, समय और स्थान की जानकारी देने वाला एक सरल सार्वजनिक सूचना पोर्टल है।',
        },
        gu: {
          title: 'ઇજ્તેમા ઇન્ડિયા વિશે',
          content: 'ઇજ્તેમા ઇન્ડિયા ભારતના તમામ રાજ્યો અને જિલ્લાઓમાં યોજાતા ઇજ્તેમાની તારીખો, સમય અને સ્થળની સરળ માહિતી આપતું જાહેર પોર્ટલ છે.',
        },
        ur: {
          title: 'اجتماع انڈیا کے بارے میں',
          content: 'اجتماع انڈیا پورے ہندوستان میں ہونے والے اجتماعات کی تاریخوں، اوقات اور مقامات کی مستند اور آسان معلومات فراہم کرنے والا عوامی پورٹل ہے۔',
        },
      },
    },
    {
      title: 'Visitor Guidelines',
      slug: 'guidelines',
      summary: 'Practical travel, health, and venue etiquette guidance for Ijtema attendees.',
      isSystem: true,
      isPublished: true,
      content:
        '1. Check the latest announcements before starting your journey.\n2. Carry essential personal medications, drinking water bottle, and identification.\n3. Follow local volunteer guidance at parking zones, wudu blocks, and entry gates.\n4. Keep walkways clear for elderly visitors and medical responders.\n5. Use designated waste bins to keep gathering grounds clean.',
    },
    {
      title: 'Privacy Policy',
      slug: 'privacy-policy',
      summary: 'How Ijtema India handles public browsing and contact enquiries.',
      isSystem: true,
      isPublished: true,
      content:
        'Public visitors do not need to create an account or log in to browse Ijtema listings, schedules, or directions. When you submit a contact enquiry, your name, email, and message are stored solely so portal coordinators can respond to your query.',
    },
    {
      title: 'Terms and Conditions',
      slug: 'terms-and-conditions',
      summary: 'Terms governing use of the Ijtema India public directory.',
      isSystem: true,
      isPublished: true,
      content:
        'Ijtema India publishes event dates, venue directions, and organizer updates as an informational directory. Always verify urgent travel updates with official local coordinators listed on the event page.',
    },
    {
      title: 'Disclaimer',
      slug: 'disclaimer',
      summary: 'Important notice regarding demonstration data and schedule accuracy.',
      isSystem: true,
      isPublished: true,
      content:
        'Entries labeled "Sample Data" are demonstration placeholders used to test automatic IST status calculations and filtering. Official gathering schedules are published only by authorized state, district, or event administrators.',
    },
  ];
  for (const pg of pageSeeds) {
    await Page.findOneAndUpdate({ slug: pg.slug }, pg, { upsert: true, new: true });
  }

  // 11. Product-specific FAQs (R-28)
  const faqSeeds = [
    {
      question: 'Do I need to create an account or register to view Ijtema dates and programmes?',
      answer:
        'No. Public visitors can search events, check IST timings, view venue directions, and read announcements without signing in.',
      category: 'Public Access',
      order: 1,
      isPublished: true,
    },
    {
      question: 'Which timezone are Ijtema start times and programme schedules shown in?',
      answer:
        'All dates, countdowns, and daily session schedules are displayed in Indian Standard Time (IST, Asia/Kolkata).',
      category: 'Schedules',
      order: 2,
      isPublished: true,
    },
    {
      question: 'How does an event move from Upcoming to Ongoing and Completed?',
      answer:
        'Status updates happen automatically on the server using IST start and end timestamps. Postponed or cancelled notices override the automatic timer.',
      category: 'Status System',
      order: 3,
      isPublished: true,
    },
    {
      question: 'How can elderly visitors check accessibility and senior citizen arrangements?',
      answer:
        'Open the individual Ijtema page and select the Facilities or Location tab to check wheelchair assistance, shaded seating, and nearest entry gates.',
      category: 'Accessibility',
      order: 4,
      isPublished: true,
    },
  ];
  for (const f of faqSeeds) {
    await FAQ.findOneAndUpdate({ question: f.question }, f, { upsert: true, new: true });
  }

  // 12. Homepage Sections
  const sectionSeeds = [
    {
      key: 'hero',
      title: 'Find Ijtema Across India',
      subtitle:
        'Discover upcoming and ongoing Ijtema, dates, timings, locations, programmes and important updates in your state or district.',
      isVisible: true,
      order: 1,
    },
    {
      key: 'search_filters',
      title: 'Search and Filter Ijtema',
      subtitle: 'Filter by name, state, district, or current gathering status.',
      isVisible: true,
      order: 2,
    },
    {
      key: 'announcements',
      title: 'Important Announcements',
      subtitle: 'Official venue, timing, and transport updates.',
      isVisible: true,
      order: 3,
    },
    {
      key: 'ongoing',
      title: 'Ongoing Ijtema',
      subtitle: 'Gatherings currently taking place across India.',
      isVisible: true,
      order: 4,
    },
    {
      key: 'upcoming',
      title: 'Upcoming Ijtema',
      subtitle: 'Scheduled gatherings ordered by nearest start date in IST.',
      isVisible: true,
      order: 5,
    },
    {
      key: 'browse_states',
      title: 'Browse by State',
      subtitle: 'Browse Ijtema gatherings across all Indian states and union territories.',
      isVisible: true,
      order: 6,
    },
    {
      key: 'quick_access',
      title: 'Quick Access',
      subtitle: 'Direct links to calendar, guidelines, districts, and help desk.',
      isVisible: true,
      order: 7,
    },
    {
      key: 'blogs',
      title: 'Ijtema Guides & Blog',
      subtitle: 'Practical checklists and travel tips for attendees across India.',
      isVisible: true,
      order: 8,
    },
  ];
  for (const sec of sectionSeeds) {
    await HomepageSection.findOneAndUpdate({ key: sec.key }, sec, { upsert: true, new: true });
  }

  // 13. Menus
  const menuSeeds = [
    {
      name: 'Primary Header Navigation',
      location: 'header' as const,
      items: DEFAULT_HEADER_MENU_ITEMS,
    },
    {
      name: 'Footer Quick Links',
      location: 'footer_quick' as const,
      items: DEFAULT_FOOTER_QUICK_ITEMS,
    },
    {
      name: 'Footer Legal & Info',
      location: 'footer_legal' as const,
      items: DEFAULT_FOOTER_LEGAL_ITEMS,
    },
  ];
  for (const m of menuSeeds) {
    await Menu.findOneAndUpdate({ location: m.location }, m, { upsert: true, new: true });
  }

  // 14. Global Settings
  await Setting.findOneAndUpdate(
    { key: 'global' },
    {
      key: 'global',
      siteName: 'Ijtema India',
      tagline: 'All India Ijtema Information Portal',
      primaryColor: '#064E3B',
      secondaryColor: '#047857',
      accentColor: '#C9A96E',
      contactEmail: 'info@ijtemaindia.org',
      helplineNote: 'Public information desk (Monday to Sunday, 09:00 AM to 08:00 PM IST)',
      footerDescription:
        'Centralized public information portal for upcoming, ongoing, and completed Ijtema gatherings across India.',
      copyrightText: 'Ijtema India. All India Ijtema Information Portal.',
      developerCredit: 'Developed and managed by SpaceOn Technology',
      maintenanceMode: false,
    },
    { upsert: true, new: true },
  );

  // 15. Sample Media entry
  await Media.findOneAndUpdate(
    { title: 'Ijtema India Portal Emblem' },
    {
      title: 'Ijtema India Portal Emblem',
      url: '/icons/icon-192.svg',
      storage: 'local',
      folder: 'branding',
      mimeType: 'image/svg+xml',
      altText: 'Ijtema India emerald arch emblem',
      kind: 'poster',
      uploadedBy: superAdmin._id,
    },
    { upsert: true, new: true },
  );

  // 16. Sample Guides & Blog Posts
  for (const { daysAgo, ...post } of BLOG_SEEDS) {
    await BlogPost.findOneAndUpdate(
      { slug: post.slug },
      { ...post, publishedAt: new Date(Date.now() - 86400_000 * daysAgo) },
      { upsert: true, new: true },
    );
  }

  await syncGujaratDecember2026Schedule(true);

  logger.info('Database seeding completed.');
}

// Execute when run directly via `tsx src/seeders/seed.ts`
const isDirectRun =
  process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('seeders/seed.ts');

if (isDirectRun) {
  connectDatabase()
    .then(() => ensureSeeded(true))
    .then(() => disconnectDatabase())
    .then(() => {
      console.log('Seed finished successfully.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
