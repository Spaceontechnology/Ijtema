import mongoose, { Schema, type Document } from 'mongoose';

export interface ISetting extends Document {
  key: string;
  siteName: string;
  tagline: string;
  logoUrl?: string;
  faviconUrl?: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  contactEmail?: string;
  contactPhone?: string;
  helplineNote?: string;
  address?: string;
  footerDescription?: string;
  copyrightText?: string;
  developerCredit?: string;
  socialLinks?: {
    whatsapp?: string;
    telegram?: string;
    youtube?: string;
  };
  seoDefaults?: {
    metaTitleSuffix?: string;
    defaultMetaDescription?: string;
  };
  maintenanceMode: boolean;
  maintenanceMessage?: string;
  smtpHost?: string;
  smtpPort?: number;
  smtpSecure?: boolean;
  smtpUser?: string;
  smtpPassEncrypted?: string;
  smtpFrom?: string;
  loginOtpEnabled?: boolean;
  syncedScheduleKeys?: string[];
}

const settingSchema = new Schema<ISetting>(
  {
    key: { type: String, required: true, unique: true, default: 'global' },
    siteName: { type: String, default: 'Ijtema India' },
    tagline: { type: String, default: 'All India Ijtema Information Portal' },
    logoUrl: { type: String, default: '' },
    faviconUrl: { type: String, default: '' },
    primaryColor: { type: String, default: '#064E3B' },
    secondaryColor: { type: String, default: '#047857' },
    accentColor: { type: String, default: '#C9A96E' },
    contactEmail: { type: String, default: 'info@ijtemaindia.org' },
    contactPhone: { type: String, default: '' },
    helplineNote: { type: String, default: '' },
    address: { type: String, default: '' },
    footerDescription: {
      type: String,
      default:
        'Centralized public information directory for upcoming, ongoing, and completed Ijtema gatherings across India.',
    },
    copyrightText: {
      type: String,
      default: 'Ijtema India. Public Information Portal.',
    },
    developerCredit: {
      type: String,
      default: 'Developed and managed by SpaceOn Technology',
    },
    socialLinks: {
      whatsapp: { type: String, default: '' },
      telegram: { type: String, default: '' },
      youtube: { type: String, default: '' },
    },
    seoDefaults: {
      metaTitleSuffix: { type: String, default: ' | Ijtema India' },
      defaultMetaDescription: {
        type: String,
        default:
          'Find upcoming, ongoing, and completed Ijtema gatherings across Indian states and districts with verified dates, IST timings, venues, and programme details.',
      },
    },
    maintenanceMode: { type: Boolean, default: false },
    maintenanceMessage: {
      type: String,
      default: 'Portal maintenance is underway. Important updates will resume shortly.',
    },
    smtpHost: { type: String, default: '', select: false },
    smtpPort: { type: Number, default: 587, select: false },
    smtpSecure: { type: Boolean, default: false, select: false },
    smtpUser: { type: String, default: '', select: false },
    smtpPassEncrypted: { type: String, default: '', select: false },
    smtpFrom: { type: String, default: 'Ijtema India <no-reply@ijtema.in>', select: false },
    loginOtpEnabled: { type: Boolean, default: true, select: false },
    syncedScheduleKeys: { type: [String], default: [], select: false },
  },
  { timestamps: true },
);

export const Setting = mongoose.model<ISetting>('Setting', settingSchema);
