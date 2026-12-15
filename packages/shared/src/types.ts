import type {
  AnnouncementType,
  FacilityKey,
  LifecycleStatus,
  OverrideStatus,
  PermissionCode,
  PublicationStatus,
  RoleSlug,
  SessionCategory,
  SupportedLocale,
} from './constants.js';
import type { ComputedEventStatus } from './status.js';

export type LocalizedStringMap = Partial<Record<SupportedLocale, string>>;

export interface StateDTO {
  _id: string;
  name: string;
  slug: string;
  code: string;
  type: 'state' | 'union_territory';
  translations?: LocalizedStringMap;
  isActive: boolean;
  upcomingCount?: number;
  ongoingCount?: number;
  completedCount?: number;
}

export interface DistrictDTO {
  _id: string;
  name: string;
  slug: string;
  state: string | StateDTO;
  translations?: LocalizedStringMap;
  isActive: boolean;
  upcomingCount?: number;
  ongoingCount?: number;
}

export interface CityDTO {
  _id: string;
  name: string;
  slug: string;
  state: string | StateDTO;
  district: string | DistrictDTO;
  isActive: boolean;
}

export interface VenueDTO {
  _id: string;
  name: string;
  slug: string;
  address: string;
  state: string | StateDTO;
  district: string | DistrictDTO;
  city?: string | CityDTO;
  latitude?: number;
  longitude?: number;
  googleMapsUrl?: string;
  nearbyRailwayStation?: string;
  nearbyBusStation?: string;
  transportInstructions?: string;
  entryExitInfo?: string;
  parkingInfo?: string;
}

export interface EventCategoryDTO {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  translations?: LocalizedStringMap;
}

export interface EventScheduleDTO {
  _id?: string;
  dayNumber: number;
  date: string;
  startTime: string;
  endTime: string;
  title: string;
  category: SessionCategory;
  speaker?: string;
  description?: string;
  instructions?: string;
  isFinalDua?: boolean;
  translations?: Partial<
    Record<
      SupportedLocale,
      {
        title?: string;
        speaker?: string;
        description?: string;
        instructions?: string;
      }
    >
  >;
}

export interface EventFacilityDTO {
  key: FacilityKey;
  label: string;
  available: boolean;
  details?: string;
}

export interface EventContactDTO {
  name: string;
  roleCategory: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  notes?: string;
  isPublic: boolean;
}

export interface EventDocumentDTO {
  title: string;
  docType: 'poster' | 'programme_pdf' | 'venue_map' | 'route_map' | 'guidelines' | 'notice' | 'other';
  url: string;
  mimeType?: string;
  sizeBytes?: number;
}

export interface EventTranslationDTO {
  title?: string;
  summary?: string;
  description?: string;
  venueName?: string;
  venueAddress?: string;
  organizerName?: string;
  importantInstructions?: string;
  finalDuaTime?: string;
  finalDuaInstructions?: string;
  guidelines?: string[];
  venueNotes?: string;
}

export interface IjtemaEventDTO {
  _id: string;
  title: string;
  slug: string;
  summary: string;
  description: string;
  category: EventCategoryDTO | string;
  state: StateDTO;
  district: DistrictDTO;
  city?: CityDTO;
  venue?: VenueDTO;
  venueName: string;
  venueAddress: string;
  latitude?: number;
  longitude?: number;
  googleMapsUrl?: string;
  nearbyRailwayStation?: string;
  nearbyBusStation?: string;
  transportInstructions?: string;
  entryExitInfo?: string;
  parkingInfo?: string;
  startDateTime: string;
  endDateTime: string;
  organizerName: string;
  organizerNotes?: string;
  importantInstructions?: string;
  finalDua?: {
    available: boolean;
    date?: string;
    time?: string;
    instructions?: string;
  };
  schedules: EventScheduleDTO[];
  facilities: EventFacilityDTO[];
  guidelines: string[];
  contacts: EventContactDTO[];
  documents: EventDocumentDTO[];
  posterUrl?: string;
  galleryImages?: Array<{ url: string; alt: string; caption?: string }>;
  publicationStatus: PublicationStatus;
  overrideStatus: OverrideStatus;
  postponedReason?: string;
  cancelledReason?: string;
  isFeatured: boolean;
  isVerified: boolean;
  isSampleData: boolean;
  displayPriority: number;
  seo?: {
    metaTitle?: string;
    metaDescription?: string;
    canonicalUrl?: string;
  };
  translations?: Partial<Record<SupportedLocale, EventTranslationDTO>>;
  computedStatus: ComputedEventStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface AnnouncementDTO {
  _id: string;
  title: string;
  slug: string;
  type: AnnouncementType;
  content: string;
  event?: Pick<IjtemaEventDTO, '_id' | 'title' | 'slug'> | string | null;
  state?: Pick<StateDTO, '_id' | 'name' | 'slug'> | string | null;
  isUrgent: boolean;
  isPublished: boolean;
  isSampleData?: boolean;
  publishedAt?: string;
  expiresAt?: string | null;
  translations?: Partial<
    Record<SupportedLocale, { title?: string; content?: string }>
  >;
}

export interface BlogPostDTO {
  _id: string;
  title: string;
  slug: string;
  category: string;
  authorName: string;
  excerpt: string;
  content: string;
  coverImageUrl?: string;
  isFeatured: boolean;
  isPublished: boolean;
  publishedAt?: string;
  seo?: {
    metaTitle?: string;
    metaDescription?: string;
  };
  translations?: Partial<
    Record<
      SupportedLocale,
      { title?: string; category?: string; excerpt?: string; content?: string }
    >
  >;
  createdAt?: string;
  updatedAt?: string;
}

export interface HomepageSectionDTO {
  _id: string;
  key: string;
  title: string;
  subtitle?: string;
  isVisible: boolean;
  order: number;
  content?: Record<string, unknown>;
  translations?: Partial<
    Record<SupportedLocale, { title?: string; subtitle?: string }>
  >;
}

export interface PublicSettingsDTO {
  siteName: string;
  tagline: string;
  logoUrl?: string;
  faviconUrl?: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  contactEmail?: string;
  contactPhone?: string;
  helplineNote?: string;
  address?: string;
  footerDescription?: string;
  copyrightText?: string;
  developerCredit?: string;
  socialLinks?: {
    whatsapp?: string;
    telegram?: string;
    youtube?: string;
  };
  maintenanceMode: boolean;
  maintenanceMessage?: string;
}

export interface AdminSmtpConfigDTO {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  from: string;
  hasPassword: boolean;
  configured: boolean;
  loginOtpEnabled: boolean;
  source: 'database' | 'env' | 'none';
}

export interface AdminSettingsDTO extends PublicSettingsDTO {
  smtp?: AdminSmtpConfigDTO;
}

export interface UserSummaryDTO {
  _id: string;
  name: string;
  email: string;
  role: {
    _id: string;
    name: string;
    slug: RoleSlug;
    permissions: string[];
    permissionCodes?: string[];
  };
  revokedPermissions?: PermissionCode[];
  assignedStates: StateDTO[];
  assignedDistricts: DistrictDTO[];
  assignedEvents: string[];
  isActive: boolean;
  lastLoginAt?: string;
  lastActiveAt?: string;
  activeSessionCount?: number;
}

export interface VisitorStatsDTO {
  activeVisitorsNow: number;
  todayUniqueVisitors: number;
  todayPageViews: number;
  totalPageViews: number;
  deviceBreakdown: {
    mobile: number;
    desktop: number;
    tablet: number;
  };
  topPages: Array<{
    path: string;
    views: number;
  }>;
  dailyTrend: Array<{
    date: string;
    uniqueVisitors: number;
    pageViews: number;
  }>;
  activeVisitorsList?: Array<{
    visitorTag: string;
    lastPath: string;
    deviceType: 'mobile' | 'tablet' | 'desktop';
    pageViews: number;
    lastSeenAt: string;
  }>;
}

export interface MenuItemDTO {
  label: string;
  href: string;
  order: number;
  isExternal?: boolean;
  isVisible: boolean;
  translations?: Record<string, string>;
}

export interface MenuDTO {
  _id?: string;
  name: string;
  location: 'header' | 'footer_quick' | 'footer_legal' | 'mobile_more';
  items: MenuItemDTO[];
  isCustomized?: boolean;
}

export interface VolunteerApplicationDTO {
  _id: string;
  name: string;
  email: string;
  phone: string;
  scopeType: 'state' | 'district';
  state?: StateDTO | string | null;
  stateName: string;
  district?: DistrictDTO | string | null;
  districtName?: string;
  city?: string;
  experienceNote?: string;
  voluntaryAcknowledged: boolean;
  status: 'pending' | 'approved' | 'rejected';
  adminNotes?: string;
  createdUserId?: string | null;
  reviewedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ActiveAdminSummaryDTO {
  _id: string;
  name: string;
  email: string;
  roleName: string;
  lastActiveAt: string;
  activeSessions: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
    serverTimeUtc?: string;
    timezone?: string;
  };
}
