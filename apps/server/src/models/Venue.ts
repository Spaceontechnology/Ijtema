import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IVenue extends Document {
  name: string;
  slug: string;
  address: string;
  state: Types.ObjectId;
  district: Types.ObjectId;
  city?: Types.ObjectId;
  latitude?: number;
  longitude?: number;
  googleMapsUrl?: string;
  nearbyRailwayStation?: string;
  nearbyBusStation?: string;
  transportInstructions?: string;
  entryExitInfo?: string;
  parkingInfo?: string;
  isActive: boolean;
}

const venueSchema = new Schema<IVenue>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    address: { type: String, required: true, trim: true },
    state: { type: Schema.Types.ObjectId, ref: 'State', required: true },
    district: { type: Schema.Types.ObjectId, ref: 'District', required: true },
    city: { type: Schema.Types.ObjectId, ref: 'City' },
    latitude: { type: Number },
    longitude: { type: Number },
    googleMapsUrl: { type: String, trim: true },
    nearbyRailwayStation: { type: String, trim: true },
    nearbyBusStation: { type: String, trim: true },
    transportInstructions: { type: String, trim: true },
    entryExitInfo: { type: String, trim: true },
    parkingInfo: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

venueSchema.index({ state: 1, district: 1 });

export const Venue = mongoose.model<IVenue>('Venue', venueSchema);
