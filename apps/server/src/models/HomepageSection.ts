import mongoose, { Schema, type Document } from 'mongoose';

export interface IHomepageSection extends Document {
  key: string;
  title: string;
  subtitle?: string;
  isVisible: boolean;
  order: number;
  content?: Record<string, unknown>;
  translations?: Record<string, { title?: string; subtitle?: string }>;
}

const homepageSectionSchema = new Schema<IHomepageSection>(
  {
    key: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true, trim: true },
    subtitle: { type: String, trim: true },
    isVisible: { type: Boolean, default: true },
    order: { type: Number, required: true },
    content: { type: Schema.Types.Mixed, default: {} },
    translations: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true },
);

homepageSectionSchema.index({ order: 1 });

export const HomepageSection = mongoose.model<IHomepageSection>(
  'HomepageSection',
  homepageSectionSchema,
);
