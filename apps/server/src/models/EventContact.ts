import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IEventContact extends Document {
  event: Types.ObjectId;
  name: string;
  roleCategory: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  notes?: string;
  isPublic: boolean;
}

const eventContactSchema = new Schema<IEventContact>(
  {
    event: { type: Schema.Types.ObjectId, ref: 'IjtemaEvent', required: true, index: true },
    name: { type: String, required: true, trim: true },
    roleCategory: { type: String, required: true, trim: true },
    phone: { type: String, trim: true },
    whatsapp: { type: String, trim: true },
    email: { type: String, trim: true },
    notes: { type: String, trim: true },
    isPublic: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const EventContact = mongoose.model<IEventContact>('EventContact', eventContactSchema);
