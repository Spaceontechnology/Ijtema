import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IDistrict extends Document {
  name: string;
  slug: string;
  state: Types.ObjectId;
  translations?: {
    en?: string;
    hi?: string;
    gu?: string;
    ur?: string;
  };
  isActive: boolean;
}

const districtSchema = new Schema<IDistrict>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    state: { type: Schema.Types.ObjectId, ref: 'State', required: true },
    translations: {
      en: { type: String },
      hi: { type: String },
      gu: { type: String },
      ur: { type: String },
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

districtSchema.index({ state: 1, name: 1 });

export const District = mongoose.model<IDistrict>('District', districtSchema);
