/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        emeraldDeep: '#064E3B',
        emeraldBrand: '#047857',
        surfaceBg: '#F8FAF9',
        cardBg: '#FFFFFF',
        inkPrimary: '#111827',
        inkSecondary: '#475569',
        inkMuted: '#64748B',
        borderSoft: '#E2E8F0',
        tintGreen: '#E8F5EC',
        liveRed: '#DC2626',
        goldAccent: '#C9A96E',
      },
      fontFamily: {
        sans: [
          '"Plus Jakarta Sans"',
          '"Noto Sans Devanagari"',
          '"Noto Sans Gujarati"',
          'system-ui',
          '-apple-system',
          'sans-serif',
        ],
        urdu: ['"Noto Nastaliq Urdu"', 'serif'],
      },
      maxWidth: {
        portal: '1280px',
      },
    },
  },
  plugins: [],
};
