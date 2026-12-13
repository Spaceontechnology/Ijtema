export const APP_TIMEZONE = 'Asia/Kolkata';

export const SUPPORTED_LOCALES = ['en', 'hi', 'gu', 'ur'] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

export const LOCALE_META: Record<
  SupportedLocale,
  { name: string; nativeName: string; dir: 'ltr' | 'rtl' }
> = {
  en: { name: 'English', nativeName: 'English', dir: 'ltr' },
  hi: { name: 'Hindi', nativeName: 'हिन्दी', dir: 'ltr' },
  gu: { name: 'Gujarati', nativeName: 'ગુજરાતી', dir: 'ltr' },
  ur: { name: 'Urdu', nativeName: 'اردو', dir: 'rtl' },
};

export const PUBLICATION_STATUSES = [
  'draft',
  'pending_approval',
  'published',
  'archived',
] as const;
export type PublicationStatus = (typeof PUBLICATION_STATUSES)[number];

export const LIFECYCLE_STATUSES = [
  'upcoming',
  'starting_today',
  'ongoing',
  'completed',
  'postponed',
  'cancelled',
] as const;
export type LifecycleStatus = (typeof LIFECYCLE_STATUSES)[number];

export const OVERRIDE_STATUSES = ['none', 'postponed', 'cancelled'] as const;
export type OverrideStatus = (typeof OVERRIDE_STATUSES)[number];

export const SESSION_CATEGORIES = [
  'bayan',
  'namaz',
  'taleem',
  'dua',
  'arrival',
  'departure',
  'other',
] as const;
export type SessionCategory = (typeof SESSION_CATEGORIES)[number];

export const ANNOUNCEMENT_TYPES = [
  'general',
  'venue_change',
  'timing_change',
  'transport_update',
  'postponement',
  'emergency',
] as const;
export type AnnouncementType = (typeof ANNOUNCEMENT_TYPES)[number];

export const ROLE_SLUGS = [
  'super_admin',
  'state_admin',
  'district_admin',
  'event_organizer',
  'content_editor',
  'moderator',
] as const;
export type RoleSlug = (typeof ROLE_SLUGS)[number];

export const FACILITY_KEYS = [
  'accommodation',
  'food',
  'drinking_water',
  'wudu',
  'toilets',
  'medical',
  'parking',
  'transportation',
  'accessibility',
  'help_desk',
  'lost_and_found',
] as const;
export type FacilityKey = (typeof FACILITY_KEYS)[number];

export const PERMISSIONS = [
  'dashboard:view',
  'events:read',
  'events:create',
  'events:update',
  'events:delete',
  'events:publish',
  'events:approve',
  'events:restore',
  'geography:manage',
  'announcements:manage',
  'media:manage',
  'cms:manage',
  'enquiries:manage',
  'users:manage',
  'roles:manage',
  'logs:view',
  'settings:manage',
] as const;
export type PermissionCode = (typeof PERMISSIONS)[number];

export interface IndianStateSeed {
  name: string;
  slug: string;
  code: string;
  type: 'state' | 'union_territory';
}

export const INDIAN_STATES_AND_UTS: IndianStateSeed[] = [
  { name: 'Andhra Pradesh', slug: 'andhra-pradesh', code: 'AP', type: 'state' },
  { name: 'Arunachal Pradesh', slug: 'arunachal-pradesh', code: 'AR', type: 'state' },
  { name: 'Assam', slug: 'assam', code: 'AS', type: 'state' },
  { name: 'Bihar', slug: 'bihar', code: 'BR', type: 'state' },
  { name: 'Chhattisgarh', slug: 'chhattisgarh', code: 'CG', type: 'state' },
  { name: 'Goa', slug: 'goa', code: 'GA', type: 'state' },
  { name: 'Gujarat', slug: 'gujarat', code: 'GJ', type: 'state' },
  { name: 'Haryana', slug: 'haryana', code: 'HR', type: 'state' },
  { name: 'Himachal Pradesh', slug: 'himachal-pradesh', code: 'HP', type: 'state' },
  { name: 'Jharkhand', slug: 'jharkhand', code: 'JH', type: 'state' },
  { name: 'Karnataka', slug: 'karnataka', code: 'KA', type: 'state' },
  { name: 'Kerala', slug: 'kerala', code: 'KL', type: 'state' },
  { name: 'Madhya Pradesh', slug: 'madhya-pradesh', code: 'MP', type: 'state' },
  { name: 'Maharashtra', slug: 'maharashtra', code: 'MH', type: 'state' },
  { name: 'Manipur', slug: 'manipur', code: 'MN', type: 'state' },
  { name: 'Meghalaya', slug: 'meghalaya', code: 'ML', type: 'state' },
  { name: 'Mizoram', slug: 'mizoram', code: 'MZ', type: 'state' },
  { name: 'Nagaland', slug: 'nagaland', code: 'NL', type: 'state' },
  { name: 'Odisha', slug: 'odisha', code: 'OD', type: 'state' },
  { name: 'Punjab', slug: 'punjab', code: 'PB', type: 'state' },
  { name: 'Rajasthan', slug: 'rajasthan', code: 'RJ', type: 'state' },
  { name: 'Sikkim', slug: 'sikkim', code: 'SK', type: 'state' },
  { name: 'Tamil Nadu', slug: 'tamil-nadu', code: 'TN', type: 'state' },
  { name: 'Telangana', slug: 'telangana', code: 'TS', type: 'state' },
  { name: 'Tripura', slug: 'tripura', code: 'TR', type: 'state' },
  { name: 'Uttar Pradesh', slug: 'uttar-pradesh', code: 'UP', type: 'state' },
  { name: 'Uttarakhand', slug: 'uttarakhand', code: 'UK', type: 'state' },
  { name: 'West Bengal', slug: 'west-bengal', code: 'WB', type: 'state' },
  { name: 'Andaman and Nicobar Islands', slug: 'andaman-and-nicobar-islands', code: 'AN', type: 'union_territory' },
  { name: 'Chandigarh', slug: 'chandigarh', code: 'CH', type: 'union_territory' },
  { name: 'Dadra and Nagar Haveli and Daman and Diu', slug: 'dadra-and-nagar-haveli-and-daman-and-diu', code: 'DN', type: 'union_territory' },
  { name: 'Delhi', slug: 'delhi', code: 'DL', type: 'union_territory' },
  { name: 'Jammu and Kashmir', slug: 'jammu-and-kashmir', code: 'JK', type: 'union_territory' },
  { name: 'Ladakh', slug: 'ladakh', code: 'LA', type: 'union_territory' },
  { name: 'Lakshadweep', slug: 'lakshadweep', code: 'LD', type: 'union_territory' },
  { name: 'Puducherry', slug: 'puducherry', code: 'PY', type: 'union_territory' },
];

export const MENU_LOCATIONS = [
  'header',
  'footer_quick',
  'footer_legal',
  'mobile_more',
] as const;
export type MenuLocation = (typeof MENU_LOCATIONS)[number];

export const DEFAULT_HEADER_MENU_ITEMS = [
  { label: 'Home', href: '/', order: 1, isVisible: true, isExternal: false },
  { label: 'All Ijtema', href: '/ijtema', order: 2, isVisible: true, isExternal: false },
  { label: 'Calendar', href: '/calendar', order: 3, isVisible: true, isExternal: false },
  { label: 'Announcements', href: '/announcements', order: 4, isVisible: true, isExternal: false },
  { label: 'Blog', href: '/blog', order: 5, isVisible: true, isExternal: false },
  { label: 'Contact', href: '/contact', order: 6, isVisible: true, isExternal: false },
];

export const DEFAULT_FOOTER_QUICK_ITEMS = [
  { label: 'All Ijtema', href: '/ijtema', order: 1, isVisible: true, isExternal: false },
  { label: 'Ijtema Calendar', href: '/calendar', order: 2, isVisible: true, isExternal: false },
  { label: 'Browse States', href: '/states', order: 3, isVisible: true, isExternal: false },
  { label: 'Guides & Blog', href: '/blog', order: 4, isVisible: true, isExternal: false },
  { label: 'Become a Volunteer', href: '/volunteer', order: 5, isVisible: true, isExternal: false },
  { label: 'Guidelines', href: '/guidelines', order: 6, isVisible: true, isExternal: false },
  { label: 'FAQs', href: '/faqs', order: 7, isVisible: true, isExternal: false },
  { label: 'Contact & Help', href: '/contact', order: 8, isVisible: true, isExternal: false },
];

export const DEFAULT_FOOTER_LEGAL_ITEMS = [
  { label: 'About Us', href: '/pages/about-us', order: 1, isVisible: true, isExternal: false },
  { label: 'Privacy Policy', href: '/pages/privacy-policy', order: 2, isVisible: true, isExternal: false },
  { label: 'Terms and Conditions', href: '/pages/terms-and-conditions', order: 3, isVisible: true, isExternal: false },
  { label: 'Disclaimer', href: '/pages/disclaimer', order: 4, isVisible: true, isExternal: false },
];
