/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        emeraldDeep: '#064E3B',
        emeraldBrand: '#047857',
        surfaceBg: '#F8FAF9',
        inkPrimary: '#111827',
        inkSecondary: '#475569',
        borderSoft: '#E2E8F0',
        tintGreen: '#E8F5EC',
      },
    },
  },
  plugins: [],
};
