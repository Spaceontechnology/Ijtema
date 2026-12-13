import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IVolunteerApplication extends Document {
  name: string;
  email: string;
  phone: string;
  scopeType: 'state' | 'district';
  state: Types.ObjectId;
  stateName: string;
  district?: Types.ObjectId | null;
  districtName?: string;
  city?: string;
  experienceNote?: string;
  voluntaryAcknowledged: boolean;
  status: 'pending' | 'approved' | 'rejected';
  adminNotes?: string;
  createdUserId?: Types.ObjectId | null;
  reviewedBy?: Types.ObjectId | null;
  reviewedAt?: Date | null;
}

const volunteerApplicationSchema = new Schema<IVolunteerApplication>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, required: true, trim: true },
    scopeType: { type: String, enum: ['state', 'district'], default: 'district' },
    state: { type: Schema.Types.ObjectId, ref: 'State', required: true },
    stateName: { type: String, required: true, trim: true },
    district: { type: Schema.Types.ObjectId, ref: 'District', default: null },
    districtName: { type: String, trim: true },
    city: { type: String, trim: true },
    experienceNote: { type: String, trim: true },
    voluntaryAcknowledged: { type: Boolean, required: true, default: false },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    adminNotes: { type: String, trim: true },
    createdUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

volunteerApplicationSchema.index({ status: 1, createdAt: -1 });
volunteerApplicationSchema.index({ email: 1, status: 1 });

export const VolunteerApplication = mongoose.model<IVolunteerApplication>(
  'VolunteerApplication',
  volunteerApplicationSchema,
);
