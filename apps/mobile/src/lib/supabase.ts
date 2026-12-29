import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Database } from '@rent-alert/shared';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';
import { env } from './env';

/**
 * Single Supabase client for screens *and* background tasks. The session lives in
 * AsyncStorage so the headless geofence task can call RPCs as the signed-in user.
 */
export const supabase = createClient<Database>(env.supabaseUrl || 'http://localhost:54321', env.supabaseKey || 'missing-key', {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Only refresh tokens while the app is in the foreground (Supabase guidance for React Native).
AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});

const PUBLIC_BUCKETS = new Set(['listing-photos', 'avatars']);

/**
 * Resolve a stored photo path to a URL. Absolute URLs (seed data) pass through.
 * With transforms enabled, Supabase resizes on the fly, which matters on mobile data.
 */
export function storageUrl(
  path: string | null | undefined,
  opts: { bucket?: 'listing-photos' | 'avatars'; width?: number; quality?: number } = {},
): string | null {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  const bucket = opts.bucket ?? 'listing-photos';
  if (!PUBLIC_BUCKETS.has(bucket)) return null;
  if (env.imageTransforms && opts.width) {
    const q = new URLSearchParams({ width: String(opts.width), quality: String(opts.quality ?? 70), resize: 'cover' });
    return `${env.supabaseUrl}/storage/v1/render/image/public/${bucket}/${path}?${q}`;
  }
  return `${env.supabaseUrl}/storage/v1/object/public/${bucket}/${path}`;
}
