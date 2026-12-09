import { create } from 'zustand';
import type { SupportedLocale } from '@ijtema/shared';
import i18n, { applyDocumentLocale } from '../locales/i18n';

export type FontScale = 'normal' | 'large' | 'xlarge';

const FONT_PX: Record<FontScale, string> = {
  normal: '16px',
  large: '18px',
  xlarge: '20px',
};

function applyFontScale(scale: FontScale) {
  if (typeof document === 'undefined') return;
  document.documentElement.style.fontSize = FONT_PX[scale];
  window.localStorage.setItem('ijtema_font_scale', scale);
}

const savedScale =
  typeof window !== 'undefined'
    ? (window.localStorage.getItem('ijtema_font_scale') as FontScale | null)
    : null;
const initialScale: FontScale =
  savedScale && savedScale in FONT_PX ? savedScale : 'normal';

if (typeof document !== 'undefined') {
  applyFontScale(initialScale);
}

interface PreferencesState {
  locale: SupportedLocale;
  fontScale: FontScale;
  isSearchOpen: boolean;
  setLocale: (locale: SupportedLocale) => void;
  setFontScale: (scale: FontScale) => void;
  setSearchOpen: (open: boolean) => void;
}

const initialLocale = (i18n.language as SupportedLocale) || 'en';

export const usePreferencesStore = create<PreferencesState>((set) => ({
  locale: initialLocale,
  fontScale: initialScale,
  isSearchOpen: false,
  setLocale: (locale) => {
    void i18n.changeLanguage(locale);
    applyDocumentLocale(locale);
    set({ locale });
  },
  setFontScale: (fontScale) => {
    applyFontScale(fontScale);
    set({ fontScale });
  },
  setSearchOpen: (open) => set({ isSearchOpen: open }),
}));
