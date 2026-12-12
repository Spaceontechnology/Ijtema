import mongoose, { Schema, type Document } from 'mongoose';

export type VisitorDeviceType = 'mobile' | 'tablet' | 'desktop';

export interface IVisitorSession extends Document {
  visitorId: string;
  dateKey: string;
  lastPath: string;
  deviceType: VisitorDeviceType;
  pageViews: number;
  firstSeenAt: Date;
  lastSeenAt: Date;
}

const visitorSessionSchema = new Schema<IVisitorSession>(
  {
    visitorId: { type: String, required: true, trim: true },
    dateKey: { type: String, required: true, trim: true },
    lastPath: { type: String, default: '/', trim: true },
    deviceType: {
      type: String,
      enum: ['mobile', 'tablet', 'desktop'],
      default: 'desktop',
    },
    pageViews: { type: Number, default: 0 },
    firstSeenAt: { type: Date, default: Date.now },
    lastSeenAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

visitorSessionSchema.index({ visitorId: 1, dateKey: 1 }, { unique: true });
visitorSessionSchema.index({ dateKey: 1 });
visitorSessionSchema.index({ lastSeenAt: -1 });

export const VisitorSession = mongoose.model<IVisitorSession>(
  'VisitorSession',
  visitorSessionSchema,
);

export interface IPageDailyStat extends Document {
  dateKey: string;
  path: string;
  views: number;
}

const pageDailyStatSchema = new Schema<IPageDailyStat>(
  {
    dateKey: { type: String, required: true, trim: true },
    path: { type: String, required: true, trim: true },
    views: { type: Number, default: 0 },
  },
  { timestamps: true },
);

pageDailyStatSchema.index({ dateKey: 1, path: 1 }, { unique: true });

export const PageDailyStat = mongoose.model<IPageDailyStat>(
  'PageDailyStat',
  pageDailyStatSchema,
);
