import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IPage extends Document {
  title: string;
  slug: string;
  content: string;
  summary?: string;
  isPublished: boolean;
  isSystem: boolean;
  seo?: {
    metaTitle?: string;
    metaDescription?: string;
  };
  translations?: Record<
    string,
    { title?: string; summary?: string; content?: string }
  >;
  updatedBy?: Types.ObjectId;
}

const pageSchema = new Schema<IPage>(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    content: { type: String, required: true },
    summary: { type: String, trim: true },
    isPublished: { type: Boolean, default: true },
    isSystem: { type: Boolean, default: false },
    seo: {
      metaTitle: { type: String, trim: true },
      metaDescription: { type: String, trim: true },
    },
    translations: { type: Schema.Types.Mixed, default: {} },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

export const Page = mongoose.model<IPage>('Page', pageSchema);
