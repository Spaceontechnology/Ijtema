import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IEventDocument extends Document {
  event: Types.ObjectId;
  title: string;
  docType: 'poster' | 'programme_pdf' | 'venue_map' | 'route_map' | 'guidelines' | 'notice' | 'other';
  url: string;
  mimeType?: string;
  sizeBytes?: number;
}

const eventDocumentSchema = new Schema<IEventDocument>(
  {
    event: { type: Schema.Types.ObjectId, ref: 'IjtemaEvent', required: true, index: true },
    title: { type: String, required: true, trim: true },
    docType: {
      type: String,
      enum: ['poster', 'programme_pdf', 'venue_map', 'route_map', 'guidelines', 'notice', 'other'],
      default: 'other',
    },
    url: { type: String, required: true, trim: true },
    mimeType: { type: String, trim: true },
    sizeBytes: { type: Number },
  },
  { timestamps: true },
);

export const EventDocument = mongoose.model<IEventDocument>('EventDocument', eventDocumentSchema);
