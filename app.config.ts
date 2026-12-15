import type { ExpoConfig } from 'expo/config';
import { APP_NAME, APP_SLUG } from './src/config.ts';

// Preview servers may share a LAN address but serve different checkouts. Label
// only the opt-in Expo Go preview; keep the slug, scheme and release name stable.
const previewBuild = process.env.PHYSICSAPP_EXPO_PREVIEW_BUILD ?? '';
const previewName = /^[a-f0-9]{7,12}$/.test(previewBuild)
  ? `${APP_NAME} Preview · ${previewBuild}`
  : APP_NAME;

const config: ExpoConfig = {
  name: previewName,
  slug: APP_SLUG,
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: APP_SLUG,
  userInterfaceStyle: 'automatic',
  ios: { icon: { light: './assets/images/icon.png', dark: './assets/images/icon-dark.png' } },
  android: {
    adaptiveIcon: {
      backgroundColor: '#FFFFFF',
      foregroundImage: './assets/images/android-icon-foreground.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: { output: 'static', favicon: './assets/images/favicon.png' },
  plugins: [
    'expo-router',
    'expo-font',
    'expo-status-bar',
    [
      'expo-splash-screen',
      { backgroundColor: '#FFFFFF', image: './assets/images/splash-icon.png', imageWidth: 140, dark: { backgroundColor: '#101419', image: './assets/images/splash-icon-dark.png' } },
    ],
  ],
  experiments: { baseUrl: process.env.EXPO_BASE_URL || '', typedRoutes: true, reactCompiler: true },
};

export default config;
