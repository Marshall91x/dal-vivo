import type { ExpoConfig } from 'expo/config';

// Single brand source, shared with the app and Tailwind; same palette as the talk slides (SPEC S6).
import brand from './src/theme/brand.json';

// Web only (SPEC S13): no native configuration on purpose.
const config: ExpoConfig = {
  name: brand.name,
  slug: 'dal-vivo',
  version: '1.0.0',
  userInterfaceStyle: 'dark',
  backgroundColor: brand.colors.background,
  platforms: ['web'],
  web: {
    favicon: './assets/favicon.png',
    name: brand.name,
    shortName: brand.name,
    lang: 'it',
    themeColor: brand.colors.background,
    backgroundColor: brand.colors.background,
    output: 'single',
  },
};

export default config;
