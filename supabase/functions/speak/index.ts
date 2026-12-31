// Turns a sentence in Twi, Fante, Ga or Ewe into speech with Khaya AI (GhanaNLP), once,
// then serves the cached audio from Storage. Phones have no voices for these languages.
// Without KHAYA_API_KEY it returns { url: null } and the app falls back to English.
import { sha256Hex } from '../_shared/crypto.ts';
import { adminClient, callerFrom, cors, fail, json, optionalEnv } from '../_shared/http.ts';

const KHAYA_LANG: Record<string, string> = { tw: 'twi', fat: 'fat', ga: 'gaa', ee: 'ewe' };
const MAX_CHARS = 400;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (!(await callerFrom(req))) return fail('Sign in to continue.', 401);

  const body = (await req.json().catch(() => null)) as { text?: string; lang?: string } | null;
  const text = String(body?.text ?? '').replace(/\s+/g, ' ').trim();
  const lang = KHAYA_LANG[String(body?.lang ?? '')];
  if (!text || !lang) return json({ url: null });
  if (text.length > MAX_CHARS) return fail('Too long to read aloud.', 413);

  const speaker = optionalEnv('KHAYA_SPEAKER') ?? 'female';
  const key = `${lang}/${await sha256Hex(`${speaker}:${text}`)}.wav`;
  const admin = adminClient();
  const storage = admin.storage.from('voice-cache');
  // Functions run inside Docker and see the API gateway as kong:8000, which a phone
  // cannot resolve. When the URL is internal, rebuild it against the host the caller
  // used — the app always reaches the gateway on the same origin it called us on.
  // In production getPublicUrl already returns the public https://<ref>.supabase.co
  // host, so the rewrite never applies there.
  const rawUrl = storage.getPublicUrl(key).data.publicUrl;
  const callerHost = req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? '';
  // The gateway forwards the host without its port (nginx $host); add the published
  // gateway port back so the URL is reachable from the phone or browser.
  const callerPort = callerHost && !/:\d+$/.test(callerHost) ? `:${optionalEnv('SUPABASE_INTERNAL_HOST_PORT') ?? '54321'}` : '';
  const callerProto = req.headers.get('x-forwarded-proto') ?? 'http';
  const publicUrl =
    callerHost && /^https?:\/\/(kong|localhost|127\.0\.0\.1)([:/]|$)/i.test(rawUrl)
      ? rawUrl.replace(/^https?:\/\/[^/]+/, `${callerProto}://${callerHost}${callerPort}`)
      : rawUrl;

  // Cached already?
  const slash = key.indexOf('/');
  const { data: existing } = await storage.list(key.slice(0, slash), { search: key.slice(slash + 1), limit: 1 });
  if (existing?.length) return json({ url: publicUrl, cached: true });

  const apiKey = optionalEnv('KHAYA_API_KEY');
  if (!apiKey) return json({ url: null });

  const res = await fetch(`${optionalEnv('KHAYA_BASE_URL') ?? 'https://api.khaya.ai'}/tts/v1/synthesize`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' },
    body: JSON.stringify({ text, language: lang, speaker_id: speaker }),
  });
  const contentType = res.headers.get('content-type') ?? '';
  const audio = new Uint8Array(await res.arrayBuffer());
  const isWav = audio.length > 4 && String.fromCharCode(...audio.slice(0, 4)) === 'RIFF';
  if (!res.ok || (!contentType.startsWith('audio/') && !isWav)) {
    console.error('khaya tts failed', res.status, new TextDecoder().decode(audio.slice(0, 200)));
    return json({ url: null });
  }

  const { error } = await storage.upload(key, audio, { contentType: 'audio/wav', upsert: true, cacheControl: '31536000' });
  if (error) {
    console.error('voice cache upload failed', error.message);
    return json({ url: null });
  }
  return json({ url: publicUrl, cached: false });
});
