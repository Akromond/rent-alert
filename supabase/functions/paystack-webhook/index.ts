// Paystack webhook. Signature checked against the raw body before anything else;
// public.complete_payment() is idempotent and checks the amount.
import { verifyPaystackSignature } from '../_shared/crypto.ts';
import { adminClient, env, json } from '../_shared/http.ts';

type Event = { event: string; data?: { reference?: string; amount?: number; status?: string } };

Deno.serve(async (req) => {
  const raw = await req.text();
  const ok = await verifyPaystackSignature(raw, req.headers.get('x-paystack-signature'), env('PAYSTACK_SECRET_KEY'));
  if (!ok) return json({ error: 'invalid signature' }, 401);

  const event = JSON.parse(raw) as Event;
  const reference = event.data?.reference;
  if (!reference || !reference.startsWith('ra_')) return json({ ignored: true });

  if (event.event === 'charge.success' || event.event === 'charge.failed') {
    const { data, error } = await adminClient().rpc('complete_payment', {
      p_reference: reference,
      p_success: event.event === 'charge.success' && event.data?.status === 'success',
      p_amount_minor: event.data?.amount ?? 0,
      p_raw: event.data ?? {},
    });
    if (error) {
      console.error('complete_payment failed', error.message);
      return json({ error: 'retry' }, 500); // Paystack retries on non-200
    }
    return json({ result: data });
  }
  return json({ ignored: true });
});
