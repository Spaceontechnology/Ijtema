import mongoose, { Schema, type Document, type Types } from 'mongoose';
import { ROLE_SLUGS, type RoleSlug } from '@ijtema/shared';

export interface IRole extends Document {
  name: string;
  slug: RoleSlug;
  description?: string;
  permissions: Types.ObjectId[];
  permissionCodes: string[];
  isSystem: boolean;
}

const roleSchema = new Schema<IRole>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, enum: ROLE_SLUGS },
    description: { type: String, trim: true },
    permissions: [{ type: Schema.Types.ObjectId, ref: 'Permission' }],
    permissionCodes: [{ type: String, trim: true }],
    isSystem: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const Role = mongoose.model<IRole>('Role', roleSchema);
