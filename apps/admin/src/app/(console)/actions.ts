'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAdmin, userClient } from '@/lib/supabase';

const str = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
const notes = (f: FormData) => str(f, 'notes') || null;

export async function reviewVerification(f: FormData) {
  const { sb } = await requireAdmin();
  const { error } = await sb.rpc('review_verification', { p_id: str(f, 'id'), p_approve: str(f, 'decision') === 'approve', p_notes: notes(f) ?? undefined });
  if (error) redirect(`/verifications?error=${encodeURIComponent(error.message)}`);
  revalidatePath('/verifications');
  revalidatePath('/');
}

export async function reviewProperty(f: FormData) {
  const { sb } = await requireAdmin();
  await sb.rpc('review_property', { p_id: str(f, 'id'), p_approve: str(f, 'decision') === 'approve', p_notes: notes(f) ?? undefined });
  revalidatePath('/properties');
  revalidatePath('/');
}

export async function reviewListing(f: FormData) {
  const { sb } = await requireAdmin();
  const decision = str(f, 'decision');
  if (decision === 'remove') {
    await sb.rpc('admin_remove_listing', { p_id: str(f, 'id'), p_notes: notes(f) ?? 'Removed by the Rent Alert team.' });
  } else {
    const { error } = await sb.rpc('review_listing', { p_id: str(f, 'id'), p_approve: decision === 'approve', p_notes: notes(f) ?? undefined });
    if (error) redirect(`/listings?error=${encodeURIComponent(error.message)}`);
  }
  revalidatePath('/listings');
  revalidatePath('/reports');
  revalidatePath('/');
}

export async function resolveReport(f: FormData) {
  const { sb } = await requireAdmin();
  const action = str(f, 'action');
  if (action === 'remove' && str(f, 'listing')) {
    await sb.rpc('admin_remove_listing', { p_id: str(f, 'listing'), p_notes: notes(f) ?? 'Removed after a report.' });
  }
  if (action === 'ban' && str(f, 'user')) {
    await sb.rpc('set_user_ban', { p_user_id: str(f, 'user'), p_banned: true, p_reason: notes(f) ?? 'Reported for breaking the no-agent rules.' });
  }
  await sb.rpc('resolve_report', { p_id: str(f, 'id'), p_status: action === 'dismiss' ? 'dismissed' : 'actioned', p_notes: notes(f) ?? undefined });
  revalidatePath('/reports');
  revalidatePath('/');
}

export async function setBan(f: FormData) {
  const { sb } = await requireAdmin();
  await sb.rpc('set_user_ban', { p_user_id: str(f, 'id'), p_banned: str(f, 'banned') === 'true', p_reason: notes(f) ?? undefined });
  revalidatePath('/users');
}

export async function setCap(f: FormData) {
  const { sb } = await requireAdmin();
  await sb.rpc('set_listing_cap', { p_user_id: str(f, 'id'), p_cap: Number(str(f, 'cap')) || 0 });
  revalidatePath('/users');
}

export async function saveConfig(f: FormData) {
  const { sb } = await requireAdmin();
  const updates: [string, unknown][] = [
    ['payments_enabled', f.get('payments_enabled') === 'on'],
    ['premium_enabled', f.get('premium_enabled') === 'on'],
    ['listing_ttl_days', Math.max(7, Math.min(120, Number(str(f, 'listing_ttl_days')) || 30))],
  ];
  for (const key of ['boost_plans', 'premium_plans']) {
    try {
      const plans = JSON.parse(str(f, key)) as unknown;
      if (Array.isArray(plans)) updates.push([key, plans]);
    } catch {
      redirect(`/settings?error=${key}`);
    }
  }
  for (const [key, value] of updates) {
    await sb.from('app_config').update({ value: value as never }).eq('key', key);
  }
  revalidatePath('/settings');
  redirect('/settings?saved=1');
}

export async function signOut() {
  const sb = await userClient();
  await sb.auth.signOut();
  redirect('/login');
}
