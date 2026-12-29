import type { Database } from '@rent-alert/shared';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const PUBLIC_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';

/** Acts as the signed-in reviewer: every action goes through RLS and the admin RPCs. */
export async function userClient() {
  const store = await cookies();
  return createServerClient<Database>(URL, PUBLIC_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Called from a Server Component: the proxy refreshes cookies instead.
        }
      },
    },
  });
}

/**
 * Server-only client with the secret key. Used only to read identity documents and to
 * sign short-lived links to them, after requireAdmin() has passed.
 */
export function serviceClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error('SUPABASE_SECRET_KEY is not set');
  return createClient<Database>(URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function requireAdmin() {
  const sb = await userClient();
  const { data } = await sb.auth.getUser();
  if (!data.user) redirect('/login');
  const { data: isAdmin } = await sb.rpc('is_admin');
  if (!isAdmin) redirect('/login?denied=1');
  return { sb, user: data.user };
}

/** Short-lived links (10 minutes) so documents never sit at a public address. */
export async function signedUrls(bucket: 'verification-docs' | 'property-docs', paths: string[]) {
  if (!paths.length) return new Map<string, string>();
  const { data } = await serviceClient().storage.from(bucket).createSignedUrls(paths, 600);
  return new Map((data ?? []).filter((d) => d.signedUrl).map((d) => [d.path ?? '', d.signedUrl]));
}

export function publicPhotoUrl(path: string | null) {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  return `${URL}/storage/v1/object/public/listing-photos/${path}`;
}
