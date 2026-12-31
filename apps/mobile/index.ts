// App entry: background tasks are registered before the router so the OS can run them
// while the app is closed (geofences on iOS, the location service on Android).
import './src/features/alerts/tasks';
import { Platform } from 'react-native';
import 'expo-router/entry';

// The exported web build (`pnpm web:build`) is a PWA: register its service worker,
// which the export script places at the site root. Only in production — the dev
// server has no /sw.js and would answer with index.html (a MIME-type error).
const nav = globalThis as {
  navigator?: { serviceWorker?: { register: (url: string, options?: { scope?: string }) => Promise<unknown> } };
};
if (!__DEV__ && Platform.OS === 'web' && nav.navigator?.serviceWorker) {
  void nav.navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
}
