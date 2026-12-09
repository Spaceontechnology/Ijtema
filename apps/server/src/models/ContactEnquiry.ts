import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IContactEnquiry extends Document {
  name: string;
  email: string;
  phone?: string;
  state?: string;
  subject: string;
  message: string;
  event?: Types.ObjectId | null;
  status: 'new' | 'in_review' | 'resolved';
  adminNotes?: string;
  reviewedBy?: Types.ObjectId;
}

const contactEnquirySchema = new Schema<IContactEnquiry>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    state: { type: String, trim: true },
    subject: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    event: { type: Schema.Types.ObjectId, ref: 'IjtemaEvent', default: null },
    status: { type: String, enum: ['new', 'in_review', 'resolved'], default: 'new' },
    adminNotes: { type: String, trim: true },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

contactEnquirySchema.index({ status: 1, createdAt: -1 });

export const ContactEnquiry = mongoose.model<IContactEnquiry>(
  'ContactEnquiry',
  contactEnquirySchema,
);
