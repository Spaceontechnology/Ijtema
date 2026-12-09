import mongoose, { Schema, type Document } from 'mongoose';

export interface IState extends Document {
  name: string;
  slug: string;
  code: string;
  type: 'state' | 'union_territory';
  translations?: {
    en?: string;
    hi?: string;
    gu?: string;
    ur?: string;
  };
  isActive: boolean;
}

const stateSchema = new Schema<IState>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    type: { type: String, enum: ['state', 'union_territory'], default: 'state' },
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

stateSchema.index({ name: 1 });

export const State = mongoose.model<IState>('State', stateSchema);
