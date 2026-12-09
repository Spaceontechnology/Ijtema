import mongoose, { Schema, type Document } from 'mongoose';

export interface IFAQ extends Document {
  question: string;
  answer: string;
  category: string;
  order: number;
  isPublished: boolean;
  translations?: Record<string, { question?: string; answer?: string }>;
}

const faqSchema = new Schema<IFAQ>(
  {
    question: { type: String, required: true, trim: true },
    answer: { type: String, required: true, trim: true },
    category: { type: String, default: 'General', trim: true },
    order: { type: Number, default: 0 },
    isPublished: { type: Boolean, default: true },
    translations: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true },
);

faqSchema.index({ isPublished: 1, order: 1 });

export const FAQ = mongoose.model<IFAQ>('FAQ', faqSchema);
