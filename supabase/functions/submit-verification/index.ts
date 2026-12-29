// Landlord and caretaker identity check (L.I. 2523 compliant).
// We collect the Ghana Card number and a live selfie, with consent, and ask a provider
// certified for the NIA Identity Verification Services platform whether the selfie matches
// the National Identity Register. No card images are collected or kept; the selfie is
// deleted as soon as the check is done.
import { encryptText, hmacHex, normalizeGhanaCard } from '../_shared/crypto.ts';
import { adminClient, callerFrom, cors, env, fail, json, optionalEnv } from '../_shared/http.ts';
import { namesMatch, sandboxCheck, type IdentityCheck } from '../_shared/identity.ts';

type Body = { kind?: string; legal_name?: string; ghana_card?: string; selfie_path?: string; consent?: boolean };

/**
 * Calls the certified provider chosen by the business. Each provider has its own request
 * format; add the mapping here once the contract is signed (endpoint, auth, response fields).
 * Until then checks wait with result "unavailable" and nobody can approve them.
 */
async function checkWithProvider(pin: string, selfieB64: string, typedName: string): Promise<IdentityCheck> {
  const provider = optionalEnv('IDENTITY_PROVIDER');
  if (provider === 'sandbox') {
    const url = optionalEnv('SUPABASE_URL') ?? '';
    const local = /127\.0\.0\.1|localhost|kong/.test(url);
    if (optionalEnv('IDENTITY_SANDBOX_ALLOWED') !== 'true' || !local) {
      return { result: 'unavailable', provider: 'sandbox-refused' };
    }
    return sandboxCheck(pin, typedName);
  }
  if (!provider) return { result: 'unavailable', provider: 'none' };
  void selfieB64;
  console.error(`identity provider "${provider}" is configured but not implemented yet`);
  return { result: 'unavailable', provider };
}

function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const caller = await callerFrom(req);
  if (!caller) return fail('Sign in to continue.', 401);
  const { user } = caller;
  if (user.is_anonymous) return fail('Add your phone number first.', 403, 'need_phone');

  const body = (await req.json().catch(() => null)) as Body | null;
  if (!body) return fail('Missing details.');
  if (body.consent !== true) return fail('Agree to the identity check to continue.', 400, 'consent');
  const kind = body.kind === 'caretaker' ? 'caretaker' : 'landlord';
  const legalName = String(body.legal_name ?? '').trim().replace(/\s+/g, ' ');
  if (legalName.length < 3 || legalName.length > 120) return fail('Enter your full name as it is on the card.', 400, 'name');
  const card = normalizeGhanaCard(String(body.ghana_card ?? ''));
  if (!card) return fail('Enter the card number like GHA-123456789-0.', 400, 'card');
  const selfiePath = String(body.selfie_path ?? '');
  if (!selfiePath.startsWith(`${user.id}/`) || selfiePath.includes('..')) return fail('Take your selfie again.', 400, 'selfie');

  const admin = adminClient();
  const { data: profile } = await admin.from('profiles').select('banned_at, is_verified_landlord').eq('id', user.id).single();
  if (profile?.banned_at) return fail('Your account is suspended.', 403, 'suspended');
  if (profile?.is_verified_landlord) return fail('You are already verified.', 409, 'already_verified');

  const { count: open } = await admin
    .from('landlord_verifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id)
    .eq('status', 'pending');
  if (open) return fail('We are already checking your details.', 409, 'pending');

  const hash = await hmacHex('SHA-256', env('VERIFICATION_PEPPER'), card);
  const { count: taken } = await admin
    .from('landlord_verifications')
    .select('id', { count: 'exact', head: true })
    .eq('ghana_card_hash', hash)
    .eq('status', 'approved')
    .neq('user_id', user.id);
  if (taken) return fail('This Ghana Card is already linked to another account.', 409, 'card_taken');

  const selfie = await admin.storage.from('verification-docs').download(selfiePath);
  if (selfie.error || !selfie.data) return fail('Your selfie did not upload. Take it again.', 400, 'selfie');
  const selfieB64 = toBase64(new Uint8Array(await selfie.data.arrayBuffer()));

  const { data: row, error } = await admin
    .from('landlord_verifications')
    .insert({
      user_id: user.id,
      kind,
      legal_name: legalName,
      ghana_card_last4: card.replace(/\D/g, '').slice(-4),
      ghana_card_hash: hash,
      ghana_card_cipher: await encryptText(card, env('VERIFICATION_KEY')),
      method: 'nia_biometric',
      consent_at: new Date().toISOString(),
    })
    .select('id')
    .single();
  if (error || !row) {
    console.error('verification insert failed', error?.message);
    await admin.storage.from('verification-docs').remove([selfiePath]);
    return fail('Something went wrong. Try again.', 500);
  }

  let check: IdentityCheck;
  try {
    check = await checkWithProvider(card, selfieB64, legalName);
  } catch (e) {
    console.error('identity provider failed', e instanceof Error ? e.message : e);
    check = { result: 'error', provider: optionalEnv('IDENTITY_PROVIDER') ?? 'none' };
  } finally {
    // Data minimisation: the selfie is only needed for the check itself.
    await admin.storage.from('verification-docs').remove([selfiePath]);
  }

  const { data: status, error: applyError } = await admin.rpc('apply_identity_result', {
    p_id: row.id,
    p_result: check.result,
    p_provider: check.provider,
    p_reference: check.reference ?? null,
    p_score: check.score ?? null,
    p_verified_name: check.fullName ?? null,
    p_auto_approve: check.result === 'match' && namesMatch(legalName, check.fullName),
  });
  if (applyError) {
    console.error('apply_identity_result failed', applyError.message);
    return fail('Something went wrong. Try again.', 500);
  }
  return json({ status, result: check.result });
});
