import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IMedia extends Document {
  title: string;
  url: string;
  publicId?: string;
  storage: 'cloudinary' | 'local' | 'external';
  folder: string;
  mimeType: string;
  sizeBytes?: number;
  altText: string;
  kind: 'image' | 'document' | 'poster' | 'video_link';
  event?: Types.ObjectId | null;
  uploadedBy?: Types.ObjectId;
}

const mediaSchema = new Schema<IMedia>(
  {
    title: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true },
    publicId: { type: String, trim: true },
    storage: { type: String, enum: ['cloudinary', 'local', 'external'], default: 'local' },
    folder: { type: String, default: 'general', trim: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number },
    altText: { type: String, required: true, trim: true },
    kind: { type: String, enum: ['image', 'document', 'poster', 'video_link'], default: 'image' },
    event: { type: Schema.Types.ObjectId, ref: 'IjtemaEvent', default: null },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

mediaSchema.index({ kind: 1, folder: 1, createdAt: -1 });

export const Media = mongoose.model<IMedia>('Media', mediaSchema);
