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
  EventContact,
  EventDocument,
  EventFacility,
  EventSchedule,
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

const DUMMY_EVENT_SLUGS = [
  'gujarat-state-ijtema-2026',
  'rajkot-district-ijtema-2026',
  'surat-district-ijtema-2026',
  'maharashtra-state-ijtema-2026',
  'rajasthan-state-ijtema-2026',
  'lucknow-zonal-ijtema-2026',
];

export async function syncGujaratDecember2026Schedule(force = false): Promise<void> {
  const SYNC_KEY = 'gujarat-dec-2026-v6';
  if (!force) {
    const existingSetting = await Setting.findOne({ key: 'global' })
      .select('+syncedScheduleKeys')
      .lean();
    if (existingSetting?.syncedScheduleKeys?.includes(SYNC_KEY)) {
      return;
    }
  }

  // Remove any leftover sample/dummy Ijtema records so only the requested Gujarat schedule remains
  const dummyEvents = await IjtemaEvent.find({
    $or: [{ isSampleData: true }, { slug: { $in: DUMMY_EVENT_SLUGS } }],
  })
    .select('_id')
    .lean();
  const dummyIds = dummyEvents.map((e) => e._id);
  if (dummyIds.length > 0) {
    await Promise.all([
      EventSchedule.deleteMany({ event: { $in: dummyIds } }),
      EventFacility.deleteMany({ event: { $in: dummyIds } }),
      EventContact.deleteMany({ event: { $in: dummyIds } }),
      EventDocument.deleteMany({ event: { $in: dummyIds } }),
      Announcement.deleteMany({ $or: [{ isSampleData: true }, { event: { $in: dummyIds } }] }),
      IjtemaEvent.deleteMany({ _id: { $in: dummyIds } }),
    ]);
  } else {
    await Announcement.deleteMany({ isSampleData: true });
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

    const isSabarkantha = item.slug === 'sabarkantha';
    const sabarkanthaDocs = isSabarkantha
      ? [
          {
            title: 'Ilol Ijtema Campus Layout Map (Dec 2026)',
            docType: 'venue_map' as const,
            url: '/images/maps/sabarkantha-ilol-dec-2026-map.jpg',
            mimeType: 'image/jpeg',
          },
        ]
      : [];

    const sabarkanthaSchedules = [
      {
        dayNumber: 1,
        date: '2026-12-15',
        startTime: '15:00',
        endTime: '18:15',
        title: 'Arrival & Camp Registration (Starts 3:00 PM IST)',
        category: 'arrival',
        description:
          'Tuesday, 15 December 2026: Incoming jamaats arrive at Ilol Ijtema Ground (Ilol - Panpur Road) starting 3:00 PM IST.',
        translations: {
          gu: {
            title: 'આગમન અને જમાત વ્યવસ્થા (બપોરે 3:00 વાગ્યાથી શરૂ)',
            description:
              'તા. 15 ડિસેમ્બર, મંગળવાર: બપોરે 3:00 વાગ્યાથી ઈલોલ - પાણપુર રોડ, ઈલોલ ઈજ્તેમા મેદાન ખાતે આગમન.',
          },
        },
      },
      {
        dayNumber: 1,
        date: '2026-12-15',
        startTime: '18:30',
        endTime: '20:30',
        title: 'After Maghrib: Evening Bayan',
        category: 'bayan',
        speaker: 'Maulana Yasin Surat Sahab',
        description: 'Opening bayan after Maghrib salah on Tuesday, 15 December 2026.',
        instructions: 'Begins immediately after Maghrib salah.',
        translations: {
          gu: {
            title: 'મગરિબ પછી: બયાન',
            speaker: 'મૌલાના યાસીન સુરત સાહેબ',
            description: 'તારીખ: 15 ડિસેમ્બર, મંગળવાર: મગરિબ નમાઝ પછી.',
            instructions: 'મગરિબની નમાઝ પછી તરત જ શરૂ થશે.',
          },
        },
      },
      {
        dayNumber: 2,
        date: '2026-12-16',
        startTime: '07:00',
        endTime: '08:15',
        title: 'After Fajr (In Main Pandal): Morning Bayan',
        category: 'bayan',
        speaker: 'Maulana Irfan Sahab',
        description: 'Wednesday, 16 December 2026: Morning bayan after Fajr salah inside the main pandal.',
        instructions: 'Begins after Fajr salah in the Main Pandal.',
        translations: {
          gu: {
            title: 'ફજર પછી, પંડાલમાં',
            speaker: 'મૌલાના ઇરફાન સાહેબ',
            description: 'તારીખ: 16 ડિસેમ્બર, બુધવાર: ફજર પછી પંડાલમાં બયાન.',
            instructions: 'ફજરની નમાઝ પછી મુખ્ય પંડાલમાં.',
          },
        },
      },
      {
        dayNumber: 2,
        date: '2026-12-16',
        startTime: '08:15',
        endTime: '09:30',
        title: 'After Fajr: Zonal Karguzari (Review)',
        category: 'taleem',
        speaker: 'Maulana Ahmad Hussain Sahab',
        description: 'Zonal karguzari and coordination review session after Fajr salah.',
        instructions: 'Follows after Fajr salah.',
        translations: {
          gu: {
            title: 'ફજર પછી, ઝોનની કારગુઝારી',
            speaker: 'મૌલાના અહમદ હુસૈન સાહેબ',
            description: 'ફજર પછી ઝોનની કારગુઝારીની બેઠક.',
            instructions: 'ફજરની નમાઝ પછી.',
          },
        },
      },
      {
        dayNumber: 2,
        date: '2026-12-16',
        startTime: '10:00',
        endTime: '11:00',
        title: '10:00 AM: Special Session (Among Key Guests / Khas Logon Mein)',
        category: 'bayan',
        speaker: 'Mufti Ilyas Sahab',
        description: 'Special guidance session at 10:00 AM IST among invited community elders and key attendees.',
        translations: {
          gu: {
            title: 'સવારે 10 વાગ્યે, ખાસ લોકોમાં',
            speaker: 'મુફ્તી ઇલિયાસ સાહેબ',
            description: 'સવારે 10:00 વાગ્યે ખાસ લોકોમાં વિશેષ માર્ગદર્શન.',
          },
        },
      },
      {
        dayNumber: 2,
        date: '2026-12-16',
        startTime: '11:00',
        endTime: '12:15',
        title: '11:00 AM (In Ibadatgah): Ulama Gathering',
        category: 'bayan',
        speaker: 'Maulana A. Rahman Sahab',
        description: 'Dedicated gathering for Ulama at 11:00 AM IST inside the Ibadatgah.',
        translations: {
          gu: {
            title: 'સવારે 11 વાગ્યે, ઇબાદતગાહમાં ઉલમાઓ વચ્ચે',
            speaker: 'મૌલાના આ રહમાંન સાહેબ',
            description: 'સવારે 11:00 વાગ્યે ઇબાદતગાહમાં ઉલમાએ કિરામ વચ્ચે વિશેષ નિશિસ્ત.',
          },
        },
      },
      {
        dayNumber: 2,
        date: '2026-12-16',
        startTime: '13:30',
        endTime: '15:00',
        title: 'After Zohr (In Main Pandal): Afternoon Bayan',
        category: 'bayan',
        speaker: 'Maulana Abid Sahab',
        description: 'Afternoon bayan after Zohr salah inside the main pandal.',
        instructions: 'Begins after Zohr salah.',
        translations: {
          gu: {
            title: 'ઝુહર પછી, પંડાલમાં',
            speaker: 'મૌલાના આબીદ સાહેબ',
            description: 'ઝુહરની નમાઝ પછી મુખ્ય પંડાલમાં બયાન.',
            instructions: 'ઝુહરની નમાઝ પછી.',
          },
        },
      },
      {
        dayNumber: 2,
        date: '2026-12-16',
        startTime: '16:45',
        endTime: '17:30',
        title: 'After Asr: Nikah Majlis',
        category: 'other',
        speaker: 'Maulana Yasin Surti Sahab',
        description: 'Collective Nikah gathering and sunnah guidance after Asr salah.',
        instructions: 'Begins after Asr salah.',
        translations: {
          gu: {
            title: 'અસર પછી, નિકાહની મજલિસ',
            speaker: 'મૌલાના યાસીન સુરતી સાહેબ',
            description: 'અસરની નમાઝ પછી સામૂહિક નિકાહની મજલિસ.',
            instructions: 'અસરની નમાઝ પછી.',
          },
        },
      },
      {
        dayNumber: 2,
        date: '2026-12-16',
        startTime: '17:30',
        endTime: '18:15',
        title: 'After Asr (In Ibadatgah): Modern-Education Students Gathering',
        category: 'bayan',
        speaker: 'Maulana Farid Sahab',
        description:
          'Guidance session after Asr salah in the Ibadatgah specifically for school, college, and modern-education students.',
        instructions: 'Begins after Asr salah in the Ibadatgah.',
        translations: {
          gu: {
            title: 'અસર પછી, ઇબાદતગાહમાં આધુનિક શિક્ષણના વિદ્યાર્થીઓ વચ્ચે',
            speaker: 'મૌલાના ફરીદ સાહેબ',
            description: 'અસર પછી ઇબાદતગાહમાં શાળા-કોલેજ અને આધુનિક શિક્ષણના વિદ્યાર્થીઓ વચ્ચે વિશેષ બયાન.',
            instructions: 'અસરની નમાઝ પછી ઇબાદતગાહમાં.',
          },
        },
      },
      {
        dayNumber: 2,
        date: '2026-12-16',
        startTime: '18:30',
        endTime: '20:30',
        title: 'After Maghrib (In Main Pandal): Main Evening Bayan',
        category: 'bayan',
        speaker: 'Maulana Ismail Sahab',
        description: 'Evening bayan after Maghrib salah inside the main pandal.',
        instructions: 'Begins after Maghrib salah in the Main Pandal.',
        translations: {
          gu: {
            title: 'મગરિબ પછી, પંડાલમાં',
            speaker: 'મૌલાના ઇસ્માઇલ સાહેબ',
            description: 'મગરિબની નમાઝ પછી મુખ્ય પંડાલમાં બયાન.',
            instructions: 'મગરિબની નમાઝ પછી મુખ્ય પંડાલમાં.',
          },
        },
      },
      {
        dayNumber: 3,
        date: '2026-12-17',
        startTime: '07:00',
        endTime: '08:30',
        title: 'After Fajr (In Main Pandal): Morning Bayan',
        category: 'bayan',
        speaker: 'Mufti Ilyas Sahab',
        description: 'Thursday, 17 December 2026: Final morning bayan after Fajr salah inside the main pandal.',
        instructions: 'Begins after Fajr salah in the Main Pandal.',
        translations: {
          gu: {
            title: 'ફજર પછી, પંડાલમાં',
            speaker: 'મુફ્તી ઇલિયાસ સાહેબ',
            description: 'તારીખ: 17 ડિસેમ્બર, ગુરૂવાર: ફજર પછી મુખ્ય પંડાલમાં બયાન.',
            instructions: 'ફજરની નમાઝ પછી મુખ્ય પંડાલમાં.',
          },
        },
      },
      {
        dayNumber: 3,
        date: '2026-12-17',
        startTime: '08:30',
        endTime: '10:00',
        title: 'After Fajr (In Ibadatgah): Amaal Karguzari',
        category: 'taleem',
        speaker: 'Maulana Farid Sahab',
        description: 'Amaal karguzari session after Fajr salah inside the Ibadatgah.',
        instructions: 'Begins after Fajr salah in the Ibadatgah.',
        translations: {
          gu: {
            title: 'ફજર પછી, ઇબાદતગાહમાં આમાલની કારગુઝારી',
            speaker: 'મૌલાના ફરીદ સાહેબ',
            description: 'ફજર પછી ઇબાદતગાહમાં આમાલની કારગુઝારી.',
            instructions: 'ફજરની નમાઝ પછી ઇબાદતગાહમાં.',
          },
        },
      },
      {
        dayNumber: 3,
        date: '2026-12-17',
        startTime: '10:15',
        endTime: '12:00',
        title: 'Aakhri Majlis (Concluding Gathering & Guidance)',
        category: 'bayan',
        speaker: 'Maulana A. Rahman Sahab',
        description: 'Concluding bayanat, final advice, and tashkeel guidance prior to Final Dua.',
        translations: {
          gu: {
            title: 'આખરી મજલિસ',
            speaker: 'મૌલાના આ રહમાંન સાહેબ',
            description: 'આખરી મજલિસ, હિદાયત અને તશ્કીલ.',
          },
        },
      },
      {
        dayNumber: 3,
        date: '2026-12-17',
        startTime: '12:00',
        endTime: '14:00',
        title: 'Final Dua (Approx. 12:00 PM IST) & Dispersal',
        category: 'dua',
        speaker: 'Maulana Ismail Sahab',
        description:
          'Collective Final Dua led by Maulana Ismail Sahab at approximately 12:00 PM IST, followed by departure up to 2:00 PM IST.',
        isFinalDua: true,
        translations: {
          gu: {
            title: 'દુઆ (આશરે બપોરે 12:00 વાગ્યે) અને રવાનગી',
            speaker: 'મૌલાના ઇસ્માઇલ સાહેબ',
            description:
              'આશરે બપોરે 12:00 વાગ્યે સામૂહિક દુઆ અને ત્યારબાદ બપોરે 2:00 વાગ્યા સુધી વ્યવસ્થિત રવાનગી.',
          },
        },
      },
    ];

    const payload = {
      title: `${item.name} District Ijtema`,
      slug: eventSlug,
      summary: isSabarkantha
        ? '3-day Sabarkantha District Ijtema at Ilol - Panpur Road, Gujarat (15 to 17 December 2026, starting 3:00 PM IST and concluding 2:00 PM IST).'
        : `3-day District Ijtema in ${item.name}, Gujarat (${item.startDay} to ${item.endDay} December 2026, starting 3:00 PM IST and concluding 2:00 PM IST).`,
      description: `3-day Tablighi Jamaat District Ijtema in ${item.name} District, Gujarat (${item.tr.gu}). Gathering begins on ${item.startDay} December 2026 at 3:00 PM IST, with Final Dua at approximately 12:00 PM IST and concluding departure up to 2:00 PM IST on ${item.endDay} December 2026.`,
      category: districtCategory._id,
      state: gujaratState._id,
      district: districtDoc._id,
      city: cityDoc._id,
      venueName: isSabarkantha
        ? 'Ilol Ijtema Ground (Ilol - Panpur Road)'
        : `${item.name} District Ijtema Ground`,
      venueAddress: isSabarkantha
        ? 'Ilol - Panpur Road, Sabarkantha District, Gujarat'
        : `${item.name} District, Gujarat`,
      ...(isSabarkantha
        ? {
            entryExitInfo:
              'Main campus approach from Ilol - Panpur Road; layout map marks Main Pandal (285 x 285 ft), Bayan/Jamat Pandal (150 x 350 ft), and Canteen (90 x 120 ft).',
            parkingInfo:
              'Two-wheeler parking near the Ilol - Panpur Road entrance and dedicated East-side Car Parking zones marked on the campus layout map.',
            posterUrl: '/images/maps/sabarkantha-ilol-dec-2026-map.jpg',
            documents: sabarkanthaDocs,
          }
        : {}),
      startDateTime: startDate,
      endDateTime: endDate,
      organizerName: `${item.name} District Organizing Committee`,
      importantInstructions:
        'Gathering starts at 3:00 PM IST on Day 1. Final Dua is at approximately 12:00 PM IST on Day 3, concluding by 2:00 PM IST. Exact local ground directions may be confirmed with the district coordination desk.',
      finalDua: {
        available: true,
        date: `2026-12-${eDay}`,
        time: 'Approx. 12:00 PM IST',
        instructions: isSabarkantha
          ? 'Final Dua led by Maulana Ismail Sahab at approximately 12:00 PM IST on Thursday, 17 December 2026 (preceded by Aakhri Majlis by Maulana A. Rahman Sahab). Departure completes up to 2:00 PM IST.'
          : `Final Dua at approximately 12:00 PM IST on ${item.endDay} December 2026, followed by orderly departure up to 2:00 PM IST.`,
      },
      schedules: isSabarkantha
        ? sabarkanthaSchedules
        : [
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
        ...(isSabarkantha
          ? [
              {
                key: 'parking',
                label: 'Two-Wheeler & Car Parking',
                available: true,
                details: 'Dedicated two-wheeler and car parking zones along Ilol - Panpur Road.',
              },
              {
                key: 'food',
                label: 'Canteen Zone',
                available: true,
                details: 'Marked 90 x 120 ft canteen area on campus map.',
              },
            ]
          : []),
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
          summary: isSabarkantha
            ? 'ઈલોલ - પાણપુર રોડ, સાબરકાંઠા ખાતે ૧૫ થી ૧૭ ડિસેમ્બર ૨૦૨૬ (બપોરે ૩:૦૦ વાગ્યાથી ૨:૦૦ વાગ્યા સુધી) ૩ દિવસીય જિલ્લા ઇજ્તેમા.'
            : `${item.tr.gu}, ગુજરાત ખાતે ૩ દિવસીય જિલ્લા ઇજ્તેમા (${item.startDay} ડિસેમ્બર બપોરે ૩:૦૦ વાગ્યાથી ${item.endDay} ડિસેમ્બર બપોરે ૨:૦૦ વાગ્યા સુધી).`,
          ...(isSabarkantha
            ? {
                description:
                  'સાબરકાંઠા જિલ્લાનો ૩ દિવસીય તબ્લીગી જમાત ઇજ્તેમા (તા. ૧૫, ૧૬, ૧૭ ડિસેમ્બર ૨૦૨૬) ઈલોલ - પાણપુર રોડ ખાતે. તા. ૧૫ ડિસેમ્બર બપોરે ૩:૦૦ વાગ્યે શરૂ અને તા. ૧૭ ડિસેમ્બર આશરે બપોરે ૧૨:૦૦ વાગ્યે આખરી દુઆ (મૌલાના ઇસ્માઇલ સાહેબ) અને બપોરે ૨:૦૦ વાગ્યા સુધી રવાનગી.',
                venueName: 'ઈલોલ ઈજ્તેમા મેદાન (ઈલોલ - પાણપુર રોડ)',
                venueAddress: 'ઈલોલ - પાણપુર રોડ, સાબરકાંઠા જિલ્લો, ગુજરાત',
                organizerName: 'સાબરકાંઠા જિલ્લા આયોજન સમિતિ',
                importantInstructions:
                  'પ્રથમ દિવસે બપોરે ૩:૦૦ વાગ્યે શરૂઆત, ત્રીજા દિવસે આશરે બપોરે ૧૨:૦૦ વાગ્યે દુઆ અને ૨:૦૦ વાગ્યે સમાપન.',
                finalDuaTime: 'આશરે બપોરે 12:00 વાગ્યે (IST)',
                finalDuaInstructions:
                  'આખરી મજલિસ (મૌલાના આ રહમાંન સાહેબ) બાદ આશરે બપોરે ૧૨:૦૦ વાગ્યે મૌલાના ઇસ્માઇલ સાહેબ દ્વારા દુઆ.',
              }
            : {}),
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
                  ...(isSabarkantha
                    ? {
                        summary: payload.summary,
                        venueName: payload.venueName,
                        venueAddress: payload.venueAddress,
                        entryExitInfo: payload.entryExitInfo,
                        parkingInfo: payload.parkingInfo,
                        posterUrl: payload.posterUrl,
                        documents: payload.documents,
                        facilities: payload.facilities,
                      }
                    : {}),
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

  const footerQuickMenu = await Menu.findOne({ location: 'footer_quick' });
  if (
    footerQuickMenu &&
    !footerQuickMenu.isCustomized &&
    !footerQuickMenu.items.some((i) => i.href === '/volunteer')
  ) {
    footerQuickMenu.items = DEFAULT_FOOTER_QUICK_ITEMS;
    await footerQuickMenu.save();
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
  await Venue.findOneAndUpdate(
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

  // 8. Real Gujarat December 2026 Schedule seeded via syncGujaratDecember2026Schedule()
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
