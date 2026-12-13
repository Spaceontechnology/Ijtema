import mongoose, { Schema, type Document } from 'mongoose';

export interface IMenuItem {
  label: string;
  href: string;
  order: number;
  isExternal?: boolean;
  isVisible: boolean;
  translations?: Record<string, string>;
}

export interface IMenu extends Document {
  name: string;
  location: 'header' | 'footer_quick' | 'footer_legal' | 'mobile_more';
  items: IMenuItem[];
  isCustomized?: boolean;
}

const menuSchema = new Schema<IMenu>(
  {
    name: { type: String, required: true, trim: true },
    location: {
      type: String,
      required: true,
      unique: true,
      enum: ['header', 'footer_quick', 'footer_legal', 'mobile_more'],
    },
    isCustomized: { type: Boolean, default: false },
    items: [
      {
        label: { type: String, required: true, trim: true },
        href: { type: String, required: true, trim: true },
        order: { type: Number, default: 0 },
        isExternal: { type: Boolean, default: false },
        isVisible: { type: Boolean, default: true },
        translations: { type: Schema.Types.Mixed, default: {} },
      },
    ],
  },
  { timestamps: true },
);

export const Menu = mongoose.model<IMenu>('Menu', menuSchema);
