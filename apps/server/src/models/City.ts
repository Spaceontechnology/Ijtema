import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ICity extends Document {
  name: string;
  slug: string;
  state: Types.ObjectId;
  district: Types.ObjectId;
  isActive: boolean;
}

const citySchema = new Schema<ICity>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    state: { type: Schema.Types.ObjectId, ref: 'State', required: true },
    district: { type: Schema.Types.ObjectId, ref: 'District', required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

citySchema.index({ state: 1, district: 1, name: 1 });

export const City = mongoose.model<ICity>('City', citySchema);
