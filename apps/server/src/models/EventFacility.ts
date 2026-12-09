import mongoose, { Schema, type Document, type Types } from 'mongoose';
import { FACILITY_KEYS, type FacilityKey } from '@ijtema/shared';

export interface IEventFacility extends Document {
  event: Types.ObjectId;
  key: FacilityKey;
  label: string;
  available: boolean;
  details?: string;
}

const eventFacilitySchema = new Schema<IEventFacility>(
  {
    event: { type: Schema.Types.ObjectId, ref: 'IjtemaEvent', required: true, index: true },
    key: { type: String, enum: FACILITY_KEYS, required: true },
    label: { type: String, required: true, trim: true },
    available: { type: Boolean, default: true },
    details: { type: String, trim: true },
  },
  { timestamps: true },
);

export const EventFacility = mongoose.model<IEventFacility>('EventFacility', eventFacilitySchema);
