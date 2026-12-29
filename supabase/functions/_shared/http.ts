import { createClient, type SupabaseClient, type User } from 'npm:@supabase/supabase-js@2';

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

export function fail(message: string, status = 400, code?: string): Response {
  return json({ error: { message, code } }, status);
}

export function env(name: string, ...fallbacks: string[]): string {
  for (const n of [name, ...fallbacks]) {
    const v = Deno.env.get(n);
    if (v) return v;
  }
  throw new Error(`Missing environment variable ${name}`);
}

export function optionalEnv(name: string): string | undefined {
  return Deno.env.get(name) || undefined;
}

const url = () => env('SUPABASE_URL');
const serviceKey = () => env('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEY');
const publicKey = () => env('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY');

/** Server-side client that bypasses RLS. Never return its data unfiltered. */
export function adminClient(): SupabaseClient {
  return createClient(url(), serviceKey(), { auth: { persistSession: false, autoRefreshToken: false } });
}

/** The signed-in caller, from the Authorization header. */
export async function callerFrom(req: Request): Promise<{ user: User; client: SupabaseClient } | null> {
  const authorization = req.headers.get('Authorization');
  if (!authorization) return null;
  const client = createClient(url(), publicKey(), {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) return null;
  return { user: data.user, client };
}

/** For internal callers (cron, other functions): the bearer token must be the service key. */
export function isServiceCall(req: Request): boolean {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  try {
    return token.length > 0 && token === serviceKey();
  } catch {
    return false;
  }
}
