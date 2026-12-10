import mongoose, { Schema, type Document } from 'mongoose';

export interface IBlogPost extends Document {
  title: string;
  slug: string;
  category: string;
  authorName: string;
  excerpt: string;
  content: string;
  coverImageUrl?: string;
  isFeatured: boolean;
  isPublished: boolean;
  publishedAt: Date;
  seo?: {
    metaTitle?: string;
    metaDescription?: string;
  };
  translations?: Record<
    string,
    { title?: string; category?: string; excerpt?: string; content?: string }
  >;
  updatedBy?: mongoose.Types.ObjectId;
}

const blogPostSchema = new Schema<IBlogPost>(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    category: { type: String, required: true, trim: true, default: 'Travel Guidance' },
    authorName: { type: String, required: true, trim: true, default: 'Ijtema India Desk' },
    excerpt: { type: String, required: true, trim: true },
    content: { type: String, required: true },
    coverImageUrl: { type: String, default: '/images/card-ijtema.webp' },
    isFeatured: { type: Boolean, default: false },
    isPublished: { type: Boolean, default: true },
    publishedAt: { type: Date, default: Date.now },
    seo: {
      metaTitle: { type: String },
      metaDescription: { type: String },
    },
    translations: { type: Schema.Types.Mixed, default: {} },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

blogPostSchema.index({ isPublished: 1, publishedAt: -1 });
blogPostSchema.index({ category: 1, isPublished: 1 });
blogPostSchema.index({ title: 'text', excerpt: 'text' });

export const BlogPost = mongoose.model<IBlogPost>('BlogPost', blogPostSchema);
