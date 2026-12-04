import type { Config } from 'tailwindcss';

// Single brand source, shared with the app and Tailwind; same palette as the talk slides (SPEC S6).
import brand from './src/theme/brand.json';

export default {
  content: ['./App.tsx', './src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    // Brand colors only, replacing Tailwind's default palette, so off-brand classes do not exist.
    colors: {
      transparent: 'transparent',
      ...brand.colors,
    },
  },
  plugins: [],
} satisfies Config;
