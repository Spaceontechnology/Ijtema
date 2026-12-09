import mongoose, { Schema, type Document, type Types } from 'mongoose';
import { ANNOUNCEMENT_TYPES, type AnnouncementType } from '@ijtema/shared';

export interface IAnnouncement extends Document {
  title: string;
  slug: string;
  type: AnnouncementType;
  content: string;
  event?: Types.ObjectId | null;
  state?: Types.ObjectId | null;
  isUrgent: boolean;
  isPublished: boolean;
  isSampleData: boolean;
  publishedAt?: Date;
  expiresAt?: Date | null;
  translations?: Record<string, { title?: string; content?: string }>;
  createdBy?: Types.ObjectId;
}

const announcementSchema = new Schema<IAnnouncement>(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    type: { type: String, enum: ANNOUNCEMENT_TYPES, default: 'general' },
    content: { type: String, required: true, trim: true },
    event: { type: Schema.Types.ObjectId, ref: 'IjtemaEvent', default: null },
    state: { type: Schema.Types.ObjectId, ref: 'State', default: null },
    isUrgent: { type: Boolean, default: false },
    isPublished: { type: Boolean, default: true },
    isSampleData: { type: Boolean, default: false },
    publishedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, default: null },
    translations: { type: Schema.Types.Mixed, default: {} },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

announcementSchema.index({ isPublished: 1, publishedAt: -1 });
announcementSchema.index({ event: 1, isPublished: 1 });

export const Announcement = mongoose.model<IAnnouncement>('Announcement', announcementSchema);
