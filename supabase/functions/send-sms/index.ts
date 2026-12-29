// Supabase Auth "Send SMS" hook: delivers sign-in codes through a Ghanaian SMS gateway
// (Arkesel by default, Hubtel optional) with the registered "RentAlert" sender ID.
import { Webhook } from 'npm:standardwebhooks@1.0.0';
import { env, json, optionalEnv } from '../_shared/http.ts';
import { smsCode, type Lang } from '../_shared/sms-copy.ts';

type HookEvent = {
  user: { phone?: string; phone_change?: string; user_metadata?: Record<string, unknown> };
  sms: { otp: string };
};

async function sendArkesel(to: string, message: string) {
  const res = await fetch('https://sms.arkesel.com/api/v2/sms/send', {
    method: 'POST',
    headers: { 'api-key': env('ARKESEL_API_KEY'), 'Content-Type': 'application/json' },
    body: JSON.stringify({ sender: optionalEnv('SMS_SENDER_ID') ?? 'RentAlert', message, recipients: [to] }),
  });
  if (!res.ok) throw new Error(`Arkesel ${res.status}: ${await res.text()}`);
}

async function sendHubtel(to: string, message: string) {
  const q = new URLSearchParams({
    clientid: env('HUBTEL_CLIENT_ID'),
    clientsecret: env('HUBTEL_CLIENT_SECRET'),
    from: optionalEnv('SMS_SENDER_ID') ?? 'RentAlert',
    to,
    content: message,
  });
  const res = await fetch(`https://smsc.hubtel.com/v1/messages/send?${q}`);
  if (!res.ok) throw new Error(`Hubtel ${res.status}: ${await res.text()}`);
}

Deno.serve(async (req) => {
  const payload = await req.text();
  const secret = env('SEND_SMS_HOOK_SECRET').replace(/^v1,whsec_/, '');
  let event: HookEvent;
  try {
    event = new Webhook(secret).verify(payload, Object.fromEntries(req.headers)) as HookEvent;
  } catch {
    return json({ error: { http_code: 401, message: 'Invalid hook signature' } }, 401);
  }

  // A guest adding a number gets the code on the new number (phone_change).
  const to = (event.user.phone_change || event.user.phone || '').replace(/^\+/, '');
  if (!/^233\d{9}$/.test(to)) {
    return json({ error: { http_code: 400, message: 'Use a Ghana mobile number.' } }, 400);
  }
  const lang = String(event.user.user_metadata?.language ?? 'en') as Lang;
  const message = smsCode(lang, event.sms.otp);

  try {
    if ((optionalEnv('SMS_PROVIDER') ?? 'arkesel') === 'hubtel') await sendHubtel(to, message);
    else await sendArkesel(to, message);
    return json({});
  } catch (e) {
    console.error('sms send failed', e instanceof Error ? e.message : e);
    return json({ error: { http_code: 502, message: 'We could not send the code. Try again in a minute.' } }, 502);
  }
});
