// Starts a Mobile Money / card payment for a featured listing or Premium.
// Prices come from app_config, never from the app. Off until payments_enabled is true.
import { adminClient, callerFrom, cors, env, fail, json, optionalEnv } from '../_shared/http.ts';

type Plan = { days: number; amount_ghs: number };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const caller = await callerFrom(req);
  if (!caller) return fail('Sign in to continue.', 401);
  const { user } = caller;
  if (user.is_anonymous) return fail('Add your phone number first.', 403, 'need_phone');

  const body = (await req.json().catch(() => ({}))) as { kind?: string; listing_id?: string; days?: number };
  const kind = body.kind === 'premium' ? 'premium' : 'boost';
  const admin = adminClient();

  const { data: config } = await admin.from('app_config').select('key, value');
  const cfg = Object.fromEntries((config ?? []).map((r) => [r.key, r.value]));
  if (cfg.payments_enabled !== true) return fail('Payments are not open yet.', 403, 'payments_off');
  if (kind === 'premium' && cfg.premium_enabled !== true) return fail('Premium is not open yet.', 403, 'premium_off');

  const plans = (kind === 'boost' ? cfg.boost_plans : cfg.premium_plans) as Plan[] | undefined;
  const plan = plans?.find((p) => p.days === Number(body.days));
  if (!plan) return fail('Choose one of the plans.', 400, 'plan');

  if (kind === 'boost') {
    const { data: listing } = await admin
      .from('listings')
      .select('id, owner_id, status')
      .eq('id', body.listing_id ?? '')
      .single();
    if (!listing || listing.owner_id !== user.id) return fail('Listing not found.', 404);
    if (listing.status !== 'active') return fail('Only live listings can be featured.', 409, 'not_live');
  }

  const reference = `ra_${crypto.randomUUID().replace(/-/g, '')}`;
  const { error: insertError } = await admin.from('payments').insert({
    user_id: user.id,
    kind,
    listing_id: kind === 'boost' ? body.listing_id : null,
    amount_ghs: plan.amount_ghs,
    days: plan.days,
    paystack_reference: reference,
  });
  if (insertError) return fail('Could not start the payment.', 500);

  // Paystack needs an email; people sign in with phone numbers, so we use a stable alias.
  const email = `${user.id.slice(0, 12)}@${optionalEnv('PAYSTACK_EMAIL_DOMAIN') ?? 'pay.rentalert.app'}`;
  const res = await fetch('https://api.paystack.co/transaction/initialize', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env('PAYSTACK_SECRET_KEY')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email,
      amount: Math.round(plan.amount_ghs * 100),
      currency: 'GHS',
      reference,
      channels: ['mobile_money', 'card'],
      callback_url: optionalEnv('PAYSTACK_CALLBACK_URL') ?? 'rentalert://payments/done',
      metadata: { user_id: user.id, kind, listing_id: body.listing_id ?? null, days: plan.days },
    }),
  });
  const out = (await res.json()) as { status: boolean; data?: { authorization_url: string } };
  if (!res.ok || !out.status || !out.data) return fail('Could not start the payment.', 502);
  return json({ reference, authorization_url: out.data.authorization_url });
});
