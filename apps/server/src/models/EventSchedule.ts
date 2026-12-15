import mongoose, { Schema, type Document, type Types } from 'mongoose';
import { SESSION_CATEGORIES, type SessionCategory } from '@ijtema/shared';

export interface IEventSchedule extends Document {
  event: Types.ObjectId;
  dayNumber: number;
  date: string;
  startTime: string;
  endTime: string;
  title: string;
  category: SessionCategory;
  speaker?: string;
  description?: string;
  instructions?: string;
  isFinalDua: boolean;
  translations?: Record<
    string,
    { title?: string; speaker?: string; description?: string; instructions?: string }
  >;
}

const eventScheduleSchema = new Schema<IEventSchedule>(
  {
    event: { type: Schema.Types.ObjectId, ref: 'IjtemaEvent', required: true, index: true },
    dayNumber: { type: Number, required: true, min: 1 },
    date: { type: String, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    category: { type: String, enum: SESSION_CATEGORIES, default: 'other' },
    speaker: { type: String, trim: true },
    description: { type: String, trim: true },
    instructions: { type: String, trim: true },
    isFinalDua: { type: Boolean, default: false },
    translations: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true },
);

export const EventSchedule = mongoose.model<IEventSchedule>('EventSchedule', eventScheduleSchema);
