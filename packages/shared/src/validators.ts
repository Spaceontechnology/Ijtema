import { z } from 'zod';
import {
  ANNOUNCEMENT_TYPES,
  FACILITY_KEYS,
  OVERRIDE_STATUSES,
  PERMISSIONS,
  PUBLICATION_STATUSES,
  ROLE_SLUGS,
  SESSION_CATEGORIES,
} from './constants.js';

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const verifyLoginOtpSchema = z.object({
  otpToken: z.string().min(20, 'Verification session token is required'),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit verification code'),
});

export const resendLoginOtpSchema = z.object({
  otpToken: z.string().min(20, 'Verification session token is required'),
});

export const visitorVisitSchema = z.object({
  visitorId: z.string().trim().min(8).max(80),
  path: z.string().trim().min(1).max(300),
  isPageView: z.boolean().default(true),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, 'Reset token is required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

export const contactEnquirySchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name').max(120),
  email: z.string().trim().email('Please enter a valid email address'),
  phone: z.string().trim().max(25).optional().or(z.literal('')),
  state: z.string().trim().max(100).optional().or(z.literal('')),
  subject: z.string().trim().min(3, 'Please enter a subject').max(180),
  message: z.string().trim().min(10, 'Please enter at least 10 characters').max(3000),
  eventId: z.string().optional(),
});

export const scheduleItemSchema = z.object({
  dayNumber: z.coerce.number().int().min(1).max(30),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format'),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:mm format'),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:mm format'),
  title: z.string().trim().min(2).max(200),
  category: z.enum(SESSION_CATEGORIES),
  speaker: z.string().trim().max(160).optional().or(z.literal('')),
  description: z.string().trim().max(1500).optional().or(z.literal('')),
  instructions: z.string().trim().max(1000).optional().or(z.literal('')),
  isFinalDua: z.boolean().optional(),
  translations: z
    .record(
      z.object({
        title: z.string().max(200).optional(),
        speaker: z.string().max(160).optional(),
        description: z.string().max(1500).optional(),
        instructions: z.string().max(1000).optional(),
      }),
    )
    .optional(),
});

export const facilityItemSchema = z.object({
  key: z.enum(FACILITY_KEYS),
  label: z.string().trim().min(2).max(100),
  available: z.boolean(),
  details: z.string().trim().max(500).optional().or(z.literal('')),
});

export const eventContactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  roleCategory: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  whatsapp: z.string().trim().max(30).optional().or(z.literal('')),
  email: z.string().trim().email().optional().or(z.literal('')),
  notes: z.string().trim().max(300).optional().or(z.literal('')),
  isPublic: z.boolean().default(true),
});

export const eventDocumentSchema = z.object({
  title: z.string().trim().min(2).max(180),
  docType: z.enum([
    'poster',
    'programme_pdf',
    'venue_map',
    'route_map',
    'guidelines',
    'notice',
    'other',
  ]),
  url: z.string().trim().min(1),
  mimeType: z.string().optional(),
  sizeBytes: z.coerce.number().optional(),
});

export const eventUpsertSchema = z
  .object({
    title: z.string().trim().min(3, 'Event title is required').max(200),
    slug: z
      .string()
      .trim()
      .regex(/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens')
      .optional(),
    summary: z.string().trim().min(10, 'Summary must be at least 10 characters').max(500),
    description: z.string().trim().min(20, 'Description must be at least 20 characters').max(10000),
    category: z.string().min(1, 'Category is required'),
    state: z.string().min(1, 'State is required'),
    district: z.string().min(1, 'District is required'),
    city: z.string().optional().or(z.literal('')),
    venue: z.string().optional().or(z.literal('')),
    venueName: z.string().trim().min(2, 'Venue name is required').max(200),
    venueAddress: z.string().trim().min(5, 'Venue address is required').max(500),
    latitude: z.coerce.number().min(-90).max(90).optional().nullable(),
    longitude: z.coerce.number().min(-180).max(180).optional().nullable(),
    googleMapsUrl: z.string().trim().url('Enter a valid URL').optional().or(z.literal('')),
    nearbyRailwayStation: z.string().trim().max(250).optional().or(z.literal('')),
    nearbyBusStation: z.string().trim().max(250).optional().or(z.literal('')),
    transportInstructions: z.string().trim().max(2000).optional().or(z.literal('')),
    entryExitInfo: z.string().trim().max(1500).optional().or(z.literal('')),
    parkingInfo: z.string().trim().max(1500).optional().or(z.literal('')),
    startDateTime: z.string().min(1, 'Start date and time is required'),
    endDateTime: z.string().min(1, 'End date and time is required'),
    organizerName: z.string().trim().min(2, 'Organizer name is required').max(200),
    organizerNotes: z.string().trim().max(1500).optional().or(z.literal('')),
    importantInstructions: z.string().trim().max(3000).optional().or(z.literal('')),
    finalDua: z
      .object({
        available: z.boolean().default(false),
        date: z.string().optional().or(z.literal('')),
        time: z.string().optional().or(z.literal('')),
        instructions: z.string().max(1000).optional().or(z.literal('')),
      })
      .optional(),
    schedules: z.array(scheduleItemSchema).default([]),
    facilities: z.array(facilityItemSchema).default([]),
    guidelines: z.array(z.string().trim().min(1).max(500)).default([]),
    contacts: z.array(eventContactSchema).default([]),
    documents: z.array(eventDocumentSchema).default([]),
    posterUrl: z.string().trim().optional().or(z.literal('')),
    galleryImages: z
      .array(
        z.object({
          url: z.string().min(1),
          alt: z.string().min(1),
          caption: z.string().optional(),
        }),
      )
      .default([]),
    publicationStatus: z.enum(PUBLICATION_STATUSES).default('draft'),
    overrideStatus: z.enum(OVERRIDE_STATUSES).default('none'),
    postponedReason: z.string().trim().max(500).optional().or(z.literal('')),
    cancelledReason: z.string().trim().max(500).optional().or(z.literal('')),
    isFeatured: z.boolean().default(false),
    isVerified: z.boolean().default(false),
    isSampleData: z.boolean().default(false),
    displayPriority: z.coerce.number().int().min(0).max(1000).default(0),
    seo: z
      .object({
        metaTitle: z.string().max(120).optional().or(z.literal('')),
        metaDescription: z.string().max(320).optional().or(z.literal('')),
        canonicalUrl: z.string().max(300).optional().or(z.literal('')),
      })
      .optional(),
    translations: z
      .record(
        z.object({
          title: z.string().max(200).optional(),
          summary: z.string().max(500).optional(),
          description: z.string().max(10000).optional(),
          venueName: z.string().max(200).optional(),
          venueAddress: z.string().max(500).optional(),
          organizerName: z.string().max(200).optional(),
          importantInstructions: z.string().max(3000).optional(),
          finalDuaTime: z.string().max(120).optional(),
          finalDuaInstructions: z.string().max(1000).optional(),
          guidelines: z.array(z.string()).optional(),
          venueNotes: z.string().max(1000).optional(),
        }),
      )
      .optional(),
  })
  .refine(
    (data) =>
      new Date(data.endDateTime).getTime() >
      new Date(data.startDateTime).getTime(),
    {
      message: 'End date and time must be after start date and time',
      path: ['endDateTime'],
    },
  );

export const announcementUpsertSchema = z.object({
  title: z.string().trim().min(3).max(200),
  type: z.enum(ANNOUNCEMENT_TYPES),
  content: z.string().trim().min(5).max(4000),
  event: z.string().optional().nullable().or(z.literal('')),
  state: z.string().optional().nullable().or(z.literal('')),
  isUrgent: z.boolean().default(false),
  isPublished: z.boolean().default(true),
  isSampleData: z.boolean().default(false),
  expiresAt: z.string().optional().nullable().or(z.literal('')),
  translations: z
    .record(
      z.object({
        title: z.string().max(200).optional(),
        content: z.string().max(4000).optional(),
      }),
    )
    .optional(),
});

export const blogPostUpsertSchema = z.object({
  title: z.string().trim().min(3).max(200),
  slug: z.string().trim().max(220).optional().or(z.literal('')),
  category: z.string().trim().min(2).max(80).default('Travel Guidance'),
  authorName: z.string().trim().min(2).max(120).default('Ijtema India Desk'),
  excerpt: z.string().trim().min(10).max(500),
  content: z.string().trim().min(20).max(25000),
  coverImageUrl: z.string().trim().max(500).optional().or(z.literal('')),
  isFeatured: z.boolean().default(false),
  isPublished: z.boolean().default(true),
  seo: z
    .object({
      metaTitle: z.string().max(120).optional().or(z.literal('')),
      metaDescription: z.string().max(320).optional().or(z.literal('')),
    })
    .optional(),
  translations: z
    .record(
      z.object({
        title: z.string().max(200).optional(),
        category: z.string().max(80).optional(),
        excerpt: z.string().max(500).optional(),
        content: z.string().max(25000).optional(),
      }),
    )
    .optional(),
});

export const userCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  password: z.string().min(8),
  roleSlug: z.enum(ROLE_SLUGS),
  assignedStates: z.array(z.string()).default([]),
  assignedDistricts: z.array(z.string()).default([]),
  assignedEvents: z.array(z.string()).default([]),
  isActive: z.boolean().default(true),
});

export const userUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().optional(),
  password: z.string().min(8, 'Password must be at least 8 characters').optional().or(z.literal('')),
  roleSlug: z.enum(ROLE_SLUGS).optional(),
  assignedStates: z.array(z.string()).optional(),
  assignedDistricts: z.array(z.string()).optional(),
  assignedEvents: z.array(z.string()).optional(),
  revokedPermissions: z.array(z.enum(PERMISSIONS)).optional(),
  isActive: z.boolean().optional(),
});

export const faqUpsertSchema = z.object({
  question: z.string().trim().min(5).max(300),
  answer: z.string().trim().min(5).max(4000),
  category: z.string().trim().min(2).max(80).default('General'),
  order: z.coerce.number().int().min(0).max(1000).default(0),
  isPublished: z.boolean().default(true),
  translations: z
    .record(
      z.object({
        question: z.string().max(300).optional(),
        answer: z.string().max(4000).optional(),
      }),
    )
    .optional(),
});

export const pageUpsertSchema = z.object({
  title: z.string().trim().min(2).max(200),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens')
    .optional()
    .or(z.literal('')),
  summary: z.string().trim().max(500).optional().or(z.literal('')),
  content: z.string().trim().min(5).max(50000),
  isPublished: z.boolean().default(true),
  seo: z
    .object({
      metaTitle: z.string().max(120).optional().or(z.literal('')),
      metaDescription: z.string().max(320).optional().or(z.literal('')),
    })
    .optional(),
  translations: z
    .record(
      z.object({
        title: z.string().max(200).optional(),
        summary: z.string().max(500).optional(),
        content: z.string().max(50000).optional(),
      }),
    )
    .optional(),
});

export const testEmailSchema = z.object({
  to: z.string().trim().email('Enter a valid recipient email address'),
  host: z.string().trim().max(200).optional(),
  port: z.coerce.number().int().min(1).max(65535).optional(),
  secure: z.boolean().optional(),
  user: z.string().trim().max(200).optional(),
  pass: z.string().max(300).optional(),
  from: z.string().trim().max(200).optional(),
});

export const adminSettingsUpdateSchema = z.object({
  siteName: z.string().trim().min(2).max(120).optional(),
  tagline: z.string().trim().max(240).optional(),
  logoUrl: z.string().trim().max(500).optional(),
  faviconUrl: z.string().trim().max(500).optional(),
  primaryColor: z.string().trim().max(40).optional(),
  secondaryColor: z.string().trim().max(40).optional(),
  accentColor: z.string().trim().max(40).optional(),
  contactEmail: z.string().trim().email().optional().or(z.literal('')),
  contactPhone: z.string().trim().max(40).optional(),
  helplineNote: z.string().trim().max(240).optional(),
  address: z.string().trim().max(300).optional(),
  footerDescription: z.string().trim().max(500).optional(),
  copyrightText: z.string().trim().max(240).optional(),
  developerCredit: z.string().trim().max(240).optional(),
  socialLinks: z
    .object({
      whatsapp: z.string().trim().max(300).optional(),
      telegram: z.string().trim().max(300).optional(),
      youtube: z.string().trim().max(300).optional(),
    })
    .optional(),
  maintenanceMode: z.boolean().optional(),
  maintenanceMessage: z.string().trim().max(400).optional(),
  smtp: z
    .object({
      host: z.string().trim().max(200).optional(),
      port: z.coerce.number().int().min(1).max(65535).optional(),
      secure: z.boolean().optional(),
      user: z.string().trim().max(200).optional(),
      pass: z.string().max(300).optional(),
      from: z.string().trim().max(200).optional(),
      loginOtpEnabled: z.boolean().optional(),
      clearPassword: z.boolean().optional(),
    })
    .optional(),
});

export const enquiryUpdateSchema = z.object({
  status: z.enum(['new', 'in_review', 'resolved']),
  adminNotes: z.string().trim().max(2000).optional().or(z.literal('')),
});

export const menuItemSchema = z.object({
  label: z.string().trim().min(1, 'Menu label is required').max(80),
  href: z
    .string()
    .trim()
    .min(1, 'Destination path or URL is required')
    .max(500)
    .refine(
      (val) =>
        val.startsWith('/') ||
        val.startsWith('https://') ||
        val.startsWith('http://') ||
        val.startsWith('mailto:') ||
        val.startsWith('tel:'),
      'Link must start with /, https://, http://, mailto:, or tel:',
    ),
  order: z.coerce.number().int().min(0).max(1000).default(0),
  isExternal: z.boolean().optional().default(false),
  isVisible: z.boolean().optional().default(true),
  translations: z.record(z.string().max(120)).optional(),
});

export const menuUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  items: z.array(menuItemSchema).max(30),
});

export const volunteerApplySchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name').max(120),
  email: z.string().trim().email('Enter a valid email address'),
  phone: z.string().trim().min(8, 'Enter a valid mobile or WhatsApp number').max(30),
  scopeType: z.enum(['state', 'district']).default('district'),
  stateId: z.string().trim().min(1, 'Please select a state'),
  districtId: z.string().trim().optional().or(z.literal('')),
  city: z.string().trim().max(120).optional().or(z.literal('')),
  experienceNote: z.string().trim().max(2000).optional().or(z.literal('')),
  voluntaryAcknowledged: z
    .boolean()
    .refine(
      (val) => val === true,
      'Please confirm this is voluntary community service with no salary.',
    ),
});

export const volunteerUpdateSchema = z.object({
  status: z.enum(['pending', 'approved', 'rejected']).optional(),
  adminNotes: z.string().trim().max(2000).optional().or(z.literal('')),
});

export const volunteerApproveAccountSchema = z.object({
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .optional()
    .or(z.literal('')),
  adminNotes: z.string().trim().max(2000).optional().or(z.literal('')),
});
