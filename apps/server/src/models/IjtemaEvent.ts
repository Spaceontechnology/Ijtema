import mongoose, { Schema, type Document, type Types } from 'mongoose';
import {
  FACILITY_KEYS,
  OVERRIDE_STATUSES,
  PUBLICATION_STATUSES,
  SESSION_CATEGORIES,
  type OverrideStatus,
  type PublicationStatus,
} from '@ijtema/shared';

export interface IIjtemaEvent extends Document {
  title: string;
  slug: string;
  summary: string;
  description: string;
  category: Types.ObjectId;
  state: Types.ObjectId;
  district: Types.ObjectId;
  city?: Types.ObjectId;
  venue?: Types.ObjectId;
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
  startDateTime: Date;
  endDateTime: Date;
  organizerName: string;
  organizerNotes?: string;
  importantInstructions?: string;
  finalDua?: {
    available: boolean;
    date?: string;
    time?: string;
    instructions?: string;
  };
  schedules: Array<{
    _id?: Types.ObjectId;
    dayNumber: number;
    date: string;
    startTime: string;
    endTime: string;
    title: string;
    category: string;
    speaker?: string;
    description?: string;
    instructions?: string;
    isFinalDua?: boolean;
    translations?: Record<
      string,
      { title?: string; speaker?: string; description?: string; instructions?: string }
    >;
  }>;
  facilities: Array<{
    key: string;
    label: string;
    available: boolean;
    details?: string;
  }>;
  guidelines: string[];
  contacts: Array<{
    name: string;
    roleCategory: string;
    phone?: string;
    whatsapp?: string;
    email?: string;
    notes?: string;
    isPublic: boolean;
  }>;
  documents: Array<{
    title: string;
    docType: string;
    url: string;
    mimeType?: string;
    sizeBytes?: number;
  }>;
  posterUrl?: string;
  galleryImages: Array<{ url: string; alt: string; caption?: string }>;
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
  translations?: Record<
    string,
    {
      title?: string;
      summary?: string;
      description?: string;
      organizerName?: string;
      guidelines?: string[];
      venueNotes?: string;
    }
  >;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  publishedAt?: Date;
  deletedAt?: Date | null;
}

const ijtemaEventSchema = new Schema<IIjtemaEvent>(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    summary: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    category: { type: Schema.Types.ObjectId, ref: 'EventCategory', required: true },
    state: { type: Schema.Types.ObjectId, ref: 'State', required: true },
    district: { type: Schema.Types.ObjectId, ref: 'District', required: true },
    city: { type: Schema.Types.ObjectId, ref: 'City' },
    venue: { type: Schema.Types.ObjectId, ref: 'Venue' },
    venueName: { type: String, required: true, trim: true },
    venueAddress: { type: String, required: true, trim: true },
    latitude: { type: Number },
    longitude: { type: Number },
    googleMapsUrl: { type: String, trim: true },
    nearbyRailwayStation: { type: String, trim: true },
    nearbyBusStation: { type: String, trim: true },
    transportInstructions: { type: String, trim: true },
    entryExitInfo: { type: String, trim: true },
    parkingInfo: { type: String, trim: true },
    startDateTime: { type: Date, required: true },
    endDateTime: { type: Date, required: true },
    organizerName: { type: String, required: true, trim: true },
    organizerNotes: { type: String, trim: true },
    importantInstructions: { type: String, trim: true },
    finalDua: {
      available: { type: Boolean, default: false },
      date: { type: String, trim: true },
      time: { type: String, trim: true },
      instructions: { type: String, trim: true },
    },
    schedules: [
      {
        dayNumber: { type: Number, required: true },
        date: { type: String, required: true },
        startTime: { type: String, required: true },
        endTime: { type: String, required: true },
        title: { type: String, required: true },
        category: { type: String, enum: SESSION_CATEGORIES, default: 'other' },
        speaker: { type: String },
        description: { type: String },
        instructions: { type: String },
        isFinalDua: { type: Boolean, default: false },
        translations: { type: Schema.Types.Mixed, default: {} },
      },
    ],
    facilities: [
      {
        key: { type: String, enum: FACILITY_KEYS, required: true },
        label: { type: String, required: true },
        available: { type: Boolean, default: true },
        details: { type: String },
      },
    ],
    guidelines: [{ type: String, trim: true }],
    contacts: [
      {
        name: { type: String, required: true },
        roleCategory: { type: String, required: true },
        phone: { type: String },
        whatsapp: { type: String },
        email: { type: String },
        notes: { type: String },
        isPublic: { type: Boolean, default: true },
      },
    ],
    documents: [
      {
        title: { type: String, required: true },
        docType: { type: String, default: 'other' },
        url: { type: String, required: true },
        mimeType: { type: String },
        sizeBytes: { type: Number },
      },
    ],
    posterUrl: { type: String, trim: true },
    galleryImages: [
      {
        url: { type: String, required: true },
        alt: { type: String, required: true },
        caption: { type: String },
      },
    ],
    publicationStatus: {
      type: String,
      enum: PUBLICATION_STATUSES,
      default: 'draft',
    },
    overrideStatus: {
      type: String,
      enum: OVERRIDE_STATUSES,
      default: 'none',
    },
    postponedReason: { type: String, trim: true },
    cancelledReason: { type: String, trim: true },
    isFeatured: { type: Boolean, default: false },
    isVerified: { type: Boolean, default: false },
    isSampleData: { type: Boolean, default: false },
    displayPriority: { type: Number, default: 0 },
    seo: {
      metaTitle: { type: String, trim: true },
      metaDescription: { type: String, trim: true },
      canonicalUrl: { type: String, trim: true },
    },
    translations: { type: Schema.Types.Mixed, default: {} },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    publishedAt: { type: Date },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

ijtemaEventSchema.index({ state: 1, district: 1, startDateTime: 1 });
ijtemaEventSchema.index({ publicationStatus: 1, startDateTime: 1, endDateTime: 1 });
ijtemaEventSchema.index({ category: 1, publicationStatus: 1 });
ijtemaEventSchema.index({ isFeatured: 1, displayPriority: -1 });
ijtemaEventSchema.index({ deletedAt: 1 });
ijtemaEventSchema.index({ title: 'text', summary: 'text', venueName: 'text' });

export const IjtemaEvent = mongoose.model<IIjtemaEvent>('IjtemaEvent', ijtemaEventSchema);
