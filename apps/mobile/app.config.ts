import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Dynamic config so secrets/keys come from the environment (EAS env vars or local .env),
 * never from source control. Build variants: development | preview | production.
 */
const VARIANT = process.env.APP_VARIANT ?? 'development';
const IS_PROD = VARIANT === 'production';
const suffix = IS_PROD ? '' : `.${VARIANT}`;

// TODO(owner): replace with the reverse-DNS id of a domain you control before the first store build.
const APP_ID = 'com.rentalert.app';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: IS_PROD ? 'Rent Alert' : `Rent Alert (${VARIANT})`,
  slug: 'rent-alert',
  scheme: IS_PROD ? 'rentalert' : `rentalert-${VARIANT}`,
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: `${APP_ID}${suffix}`,
    supportsTablet: false,
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    package: `${APP_ID}${suffix}`,
    adaptiveIcon: {
      backgroundColor: '#B84F2A',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    // The browser build is a proper PWA (see `pnpm web:build`): installable,
    // standalone, offline-tolerant. The export script (apps/mobile/scripts/
    // finish-web-export.mjs) places pwa/sw.js and the manifest at the site root.
    output: 'single',
    favicon: './assets/favicon.png',
    name: IS_PROD ? 'Rent Alert' : `Rent Alert (${VARIANT})`,
    shortName: 'Rent Alert',
    description: 'Direct landlord-to-tenant rentals across Ghana, with proximity alerts. No agents.',
    lang: 'en',
    display: 'standalone',
    orientation: 'portrait-primary',
    startUrl: '/',
    scope: '/',
    themeColor: '#B84F2A',
    backgroundColor: '#F7F2EA',
    icons: [
      { src: './assets/pwa/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: './assets/pwa/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: './assets/pwa/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: './assets/pwa/maskable-1024.png', sizes: '1024x1024', type: 'image/png', purpose: 'maskable' },
    ],
    splash: {
      backgroundColor: '#F7F2EA',
      image: './assets/splash-icon.png',
      resizeMode: 'contain',
    },
  },
  plugins: [
    'expo-router',
    'expo-font',
    'expo-image',
    'expo-localization',
    'expo-status-bar',
    // Spoken alerts and listings can play while driving with the screen off. No microphone.
    ['expo-audio', { recordAudioAndroid: false, enableBackgroundPlayback: true }],
    [
      'expo-splash-screen',
      {
        backgroundColor: '#F7F2EA',
        image: './assets/splash-icon.png',
        imageWidth: 120,
        dark: { backgroundColor: '#161C2E', image: './assets/splash-icon-dark.png' },
      },
    ],
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'Rent Alert uses your location to show places for rent around you and to give you directions.',
        locationAlwaysAndWhenInUsePermission:
          'Allow "Always" so Rent Alert can tell you when you pass a place for rent nearby, even when the app is closed. You can switch alerts off any time.',
        isIosBackgroundLocationEnabled: true,
        isAndroidBackgroundLocationEnabled: true,
        isAndroidForegroundServiceEnabled: true,
      },
    ],
    [
      'expo-notifications',
      {
        color: '#B84F2A',
        icon: './assets/notification-icon.png',
        // Spoken alert per language: chime + "A place for rent is near you". See assets/sounds/README.md.
        sounds: ['en', 'tw', 'ga', 'fat', 'ee'].map((l) => `./assets/sounds/alert_${l}.wav`),
      },
    ],
    [
      'react-native-maps',
      {
        androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_ANDROID_API_KEY,
        iosGoogleMapsApiKey: process.env.GOOGLE_MAPS_IOS_API_KEY,
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: 'Rent Alert needs your photos so you can add pictures of your property.',
        cameraPermission: 'Rent Alert uses the camera to photograph your property and your Ghana Card for verification.',
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    eas: { projectId: process.env.EAS_PROJECT_ID },
  },
});
