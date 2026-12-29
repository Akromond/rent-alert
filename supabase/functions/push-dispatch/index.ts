// Drains public.notification_outbox through the Expo push service, in each person's
// language. Called every minute by pg_cron (see the notifications migration) with the
// service key. Safe to run concurrently: a row is only marked sent after delivery.
import { adminClient, fail, isServiceCall, json, optionalEnv } from '../_shared/http.ts';
import { renderPush, type Lang } from '../_shared/push-copy.ts';

type Row = { id: number; user_id: string; kind: string; data: Record<string, unknown>; attempts: number };
type Ticket = { status: 'ok' | 'error'; message?: string; details?: { error?: string } };
type Message = {
  to: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  sound: string;
  channelId: string;
  priority: 'high';
};
const LANGS = ['en', 'tw', 'fat', 'ga', 'ee'];

Deno.serve(async (req) => {
  if (!isServiceCall(req)) return fail('Forbidden', 403);
  const admin = adminClient();

  const { data: rows, error } = await admin
    .from('notification_outbox')
    .select('id, user_id, kind, data, attempts')
    .is('sent_at', null)
    .lt('attempts', 5)
    .order('created_at')
    .limit(300);
  if (error) return fail(error.message, 500);
  if (!rows?.length) return json({ sent: 0 });

  const userIds = [...new Set((rows as Row[]).map((r) => r.user_id))];
  const [{ data: tokens }, { data: profiles }] = await Promise.all([
    admin.from('push_tokens').select('token, user_id').in('user_id', userIds),
    admin.from('profiles').select('id, preferred_language').in('id', userIds),
  ]);
  const langOf = new Map((profiles ?? []).map((p) => [p.id as string, LANGS.includes(p.preferred_language) ? (p.preferred_language as Lang) : 'en']));
  const tokensOf = new Map<string, string[]>();
  for (const t of tokens ?? []) tokensOf.set(t.user_id, [...(tokensOf.get(t.user_id) ?? []), t.token]);

  const messages: Message[] = [];
  const owner: number[] = []; // outbox row id for each message
  const delivered = new Set<number>();
  for (const row of rows as Row[]) {
    const lang = langOf.get(row.user_id) ?? 'en';
    const copy = renderPush(row, lang);
    const userTokens = tokensOf.get(row.user_id) ?? [];
    if (!copy || userTokens.length === 0) {
      delivered.add(row.id); // nothing to deliver to: done
      continue;
    }
    for (const to of userTokens) {
      messages.push({
        to,
        title: copy.title,
        body: copy.body,
        data: { url: copy.url, kind: row.kind },
        // Alerts use the spoken sound in the person's language (bundled in the app).
        sound: copy.channel === 'alerts' ? `alert_${lang}.wav` : 'default',
        channelId: copy.channel === 'alerts' ? `alerts-${lang}` : copy.channel,
        priority: 'high',
      });
      owner.push(row.id);
    }
  }

  const dead: string[] = [];
  const errors = new Map<number, string>();
  const accessToken = optionalEnv('EXPO_ACCESS_TOKEN');
  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100);
    try {
      const res = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify(chunk),
      });
      const tickets = ((await res.json()) as { data?: Ticket[] }).data ?? [];
      tickets.forEach((ticket, j) => {
        const rowId = owner[i + j]!;
        if (ticket.status === 'ok') delivered.add(rowId);
        else {
          if (ticket.details?.error === 'DeviceNotRegistered') dead.push(chunk[j]!.to);
          errors.set(rowId, ticket.message ?? 'push error');
        }
      });
    } catch (e) {
      chunk.forEach((_, j) => errors.set(owner[i + j]!, e instanceof Error ? e.message : 'network error'));
    }
  }

  if (dead.length) await admin.from('push_tokens').delete().in('token', dead);
  if (delivered.size) {
    await admin.from('notification_outbox').update({ sent_at: new Date().toISOString() }).in('id', [...delivered]);
  }
  for (const [id, message] of errors) {
    if (delivered.has(id)) continue;
    const row = (rows as Row[]).find((r) => r.id === id)!;
    await admin.from('notification_outbox').update({ attempts: row.attempts + 1, last_error: message }).eq('id', id);
  }
  return json({ sent: delivered.size, failed: errors.size, removedTokens: dead.length });
});
