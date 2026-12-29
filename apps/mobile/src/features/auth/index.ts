import type { Tables } from '@rent-alert/shared';
import type { Session } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { create } from 'zustand';
import { useComfort } from '@/features/comfort/store';
import { supabase } from '@/lib/supabase';

export type Profile = Tables<'profiles'>;

type AuthState = { session: Session | null; ready: boolean };
export const useAuth = create<AuthState>(() => ({ session: null, ready: false }));

let started = false;

/** Call once at startup. Keeps useAuth in sync with Supabase and syncs the chosen language. */
export function startAuth() {
  if (started) return;
  started = true;
  void supabase.auth.getSession().then(({ data }) => useAuth.setState({ session: data.session, ready: true }));
  supabase.auth.onAuthStateChange((_event, session) => {
    useAuth.setState({ session, ready: true });
  });
}

/** Guests can browse and get alerts. Creates an anonymous session when there is none. */
export async function ensureSession(): Promise<Session | null> {
  const current = useAuth.getState().session ?? (await supabase.auth.getSession()).data.session;
  if (current) return current;
  const { data, error } = await supabase.auth.signInAnonymously({
    options: { data: { language: useComfort.getState().language } },
  });
  if (error) throw error;
  return data.session;
}

export const isFullUser = (s: Session | null | undefined) => !!s && !s.user.is_anonymous;

export function useSession() {
  return useAuth((s) => s.session);
}

export function useIsFullUser() {
  return useAuth((s) => isFullUser(s.session));
}

export function useProfile() {
  const uid = useAuth((s) => s.session?.user.id);
  return useQuery({
    queryKey: ['profile', uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', uid!).single();
      if (error) throw error;
      return data;
    },
  });
}

export function useRefreshProfile() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ['profile'] });
}

// ---------------------------------------------------------------------------
// Phone sign-in. A guest who adds a number keeps their saved places and alerts
// (the anonymous account is upgraded). If the number already has an account,
// we sign into that account instead.
// ---------------------------------------------------------------------------
export type CodeMode = 'link' | 'signin';

export async function sendCode(phoneE164: string): Promise<CodeMode> {
  const { data } = await supabase.auth.getSession();
  const language = useComfort.getState().language;
  if (data.session?.user.is_anonymous) {
    const { error } = await supabase.auth.updateUser({ phone: phoneE164, data: { language } });
    if (!error) return 'link';
    if (!/already|registered|exists|taken/i.test(error.message)) throw error;
  }
  const { error } = await supabase.auth.signInWithOtp({ phone: phoneE164, options: { data: { language } } });
  if (error) throw error;
  return 'signin';
}

export async function verifyCode(phoneE164: string, token: string, mode: CodeMode) {
  const { data, error } = await supabase.auth.verifyOtp({
    phone: phoneE164,
    token,
    type: mode === 'link' ? 'phone_change' : 'sms',
  });
  if (error) throw error;
  return data.session;
}

export async function updateProfile(patch: { full_name?: string; active_mode?: 'tenant' | 'landlord'; preferred_language?: string }) {
  const uid = useAuth.getState().session?.user.id;
  if (!uid) throw new Error('not signed in');
  const { error } = await supabase.from('profiles').update(patch).eq('id', uid);
  if (error) throw error;
}

export async function signOut() {
  await supabase.auth.signOut();
  useAuth.setState({ session: null });
}

export async function deleteAccount() {
  const { error } = await supabase.functions.invoke('delete-account', { body: {} });
  if (error) throw error;
  await supabase.auth.signOut().catch(() => {});
  useAuth.setState({ session: null });
}

/** Friendly message for Supabase/Postgres errors raised by our RPCs. */
export function errorMessage(e: unknown, fallback: string): string {
  if (e && typeof e === 'object' && 'message' in e) {
    const msg = String((e as { message: unknown }).message);
    // Our RPCs raise plain-language messages; pass those through, hide technical ones.
    if (msg && msg.length < 160 && !/violates|syntax|relation|function|column|JWT|fetch/i.test(msg)) return msg;
  }
  return fallback;
}
