import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IRefreshTokenEntry {
  tokenHash: string;
  familyId: string;
  expiresAt: Date;
  createdAt: Date;
}

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: Types.ObjectId;
  assignedStates: Types.ObjectId[];
  assignedDistricts: Types.ObjectId[];
  assignedEvents: Types.ObjectId[];
  isActive: boolean;
  twoFactorEnabled: boolean;
  revokedPermissions: string[];
  lastLoginAt?: Date;
  resetPasswordTokenHash?: string;
  resetPasswordExpiresAt?: Date;
  refreshTokens: IRefreshTokenEntry[];
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: Schema.Types.ObjectId, ref: 'Role', required: true },
    assignedStates: [{ type: Schema.Types.ObjectId, ref: 'State' }],
    assignedDistricts: [{ type: Schema.Types.ObjectId, ref: 'District' }],
    assignedEvents: [{ type: Schema.Types.ObjectId, ref: 'IjtemaEvent' }],
    isActive: { type: Boolean, default: true },
    twoFactorEnabled: { type: Boolean, default: false },
    revokedPermissions: [{ type: String, trim: true }],
    lastLoginAt: { type: Date },
    resetPasswordTokenHash: { type: String, select: false },
    resetPasswordExpiresAt: { type: Date, select: false },
    refreshTokens: {
      type: [
        {
          tokenHash: { type: String, required: true },
          familyId: { type: String, required: true },
          expiresAt: { type: Date, required: true },
          createdAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
      select: false,
    },
  },
  { timestamps: true },
);

userSchema.index({ role: 1, isActive: 1 });

export const User = mongoose.model<IUser>('User', userSchema);
