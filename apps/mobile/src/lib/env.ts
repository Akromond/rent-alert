/**
 * Public runtime configuration. EXPO_PUBLIC_* values are inlined at build time and are
 * visible inside the app binary, so only publishable keys belong here, never secrets.
 * (Expo only inlines static `process.env.EXPO_PUBLIC_X` references.)
 */
export const env = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseKey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '',
  /** Supabase image transformations (Pro plan / local imgproxy). */
  imageTransforms: process.env.EXPO_PUBLIC_IMAGE_TRANSFORMS === 'true',
};

export function assertEnv() {
  const missing = Object.entries({
    EXPO_PUBLIC_SUPABASE_URL: env.supabaseUrl,
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: env.supabaseKey,
  })
    .filter(([, v]) => !v)
    .map(([k]) => k);
  if (missing.length) {
    throw new Error(`Missing environment variables: ${missing.join(', ')}. Copy apps/mobile/.env.example to .env.`);
  }
}
