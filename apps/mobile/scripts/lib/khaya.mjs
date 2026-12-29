// Minimal Khaya AI (GhanaNLP) client for the build scripts: translation and text to speech.
// API: https://api.khaya.ai, key sent as "Authorization: Bearer <KHAYA_API_KEY>".
const BASE = process.env.KHAYA_BASE_URL ?? 'https://api.khaya.ai';

/** Our language codes to Khaya's. Translation and speech use different codes for Twi and Ewe. */
export const TRANSLATE_CODE = { tw: 'twi', fat: 'fat', ga: 'gaa', ee: 'ewe' };
export const SPEECH_CODE = { en: 'eng', tw: 'twi', fat: 'fat', ga: 'gaa', ee: 'ewe' };
export const SPEAKERS = ['female', 'male_low', 'male_high'];

export function apiKey() {
  const key = process.env.KHAYA_API_KEY;
  if (!key) {
    console.error('Set KHAYA_API_KEY first. Get a key at https://khaya.ai and run again.');
    process.exit(1);
  }
  return key;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Khaya sends the effective limit and remaining calls on successful responses.
// Pace requests to the limit instead of repeatedly consuming the 429 retry budget.
let requestLimit = 0;
let lastRequestAt = 0;

async function paceRequest() {
  if (requestLimit) {
    const interval = Math.ceil(60_000 / requestLimit) + 250;
    const waitFor = interval - (Date.now() - lastRequestAt);
    if (waitFor > 0) await wait(waitFor);
  }
  lastRequestAt = Date.now();
}

/** POST with retries on rate limits and server errors, honouring Retry-After (max 60 s). */
async function post(path, body, accept) {
  const key = apiKey();
  for (let attempt = 1; ; attempt++) {
    await paceRequest();
    let res;
    try {
      res = await fetch(`${BASE}${path}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Accept: accept },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(30_000),
      });
    } catch (error) {
      // Network interruptions are common on Ghanaian mobile connections. Keep
      // retrying indefinitely; the caller checkpoints completed sentences.
      await wait(Math.min(60_000, 1000 * 2 ** Math.min(attempt, 6)));
      continue;
    }
    if (res.ok) {
      const limit = Number(res.headers.get('x-ratelimit-limit-minute'));
      if (Number.isFinite(limit) && limit > 0) requestLimit = limit;
      return res;
    }
    if (res.status === 401 || res.status === 403) throw new Error('Khaya refused the API key. Check KHAYA_API_KEY.');
    if (res.status === 402) throw new Error('The Khaya account is out of credits. Top up and run again; finished lines are kept.');
    if (res.status === 429 || res.status >= 500) {
      const errorText = await res.text();
      let retryAfter = Number(res.headers.get('retry-after'));
      try {
        const parsed = JSON.parse(errorText);
        retryAfter = Number(parsed?.detail?.retry_after_seconds ?? parsed?.retry_after_seconds ?? retryAfter);
      } catch {
        // Keep the Retry-After header when the body is not JSON.
      }
      const delay = Math.min(60_000, Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 1000 * 2 ** attempt);
      await wait(delay);
      continue;
    }
    throw new Error(`Khaya ${path} failed with ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }
}

export async function translate(text, lang) {
  const res = await post('/translate/v1/translate', { in: text, lang: `eng-${TRANSLATE_CODE[lang]}` }, 'application/json');
  const body = await res.json();
  const out = typeof body === 'string' ? body : body?.text;
  if (typeof out !== 'string') throw new Error(`Unexpected translation response: ${JSON.stringify(body).slice(0, 200)}`);
  return out.trim();
}

/** Returns WAV bytes. */
export async function speak(text, lang, speaker = 'female') {
  const res = await post('/tts/v1/synthesize', { text, language: SPEECH_CODE[lang], speaker_id: speaker }, 'audio/wav');
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.toString('ascii', 0, 4) !== 'RIFF') throw new Error(`Khaya speech did not return a WAV file for ${lang}.`);
  return bytes;
}
