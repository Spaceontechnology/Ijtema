import mongoose, { Schema, type Document } from 'mongoose';

export interface IEventCategory extends Document {
  name: string;
  slug: string;
  description?: string;
  translations?: {
    en?: string;
    hi?: string;
    gu?: string;
    ur?: string;
  };
  isActive: boolean;
}

const eventCategorySchema = new Schema<IEventCategory>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, trim: true },
    translations: {
      en: { type: String },
      hi: { type: String },
      gu: { type: String },
      ur: { type: String },
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const EventCategory = mongoose.model<IEventCategory>('EventCategory', eventCategorySchema);
