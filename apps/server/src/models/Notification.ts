import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface INotification extends Document {
  recipient?: Types.ObjectId | null;
  title: string;
  message: string;
  type: 'info' | 'approval' | 'enquiry' | 'system';
  link?: string;
  isRead: boolean;
}

const notificationSchema = new Schema<INotification>(
  {
    recipient: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    type: { type: String, enum: ['info', 'approval', 'enquiry', 'system'], default: 'info' },
    link: { type: String, trim: true },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true },
);

notificationSchema.index({ isRead: 1, createdAt: -1 });

export const Notification = mongoose.model<INotification>(
  'Notification',
  notificationSchema,
);
