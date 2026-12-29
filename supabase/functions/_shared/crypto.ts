// Pure Web Crypto helpers. No Deno globals, so they also run under Node (unit tests).

const enc = new TextEncoder();

export function toHex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

function fromBase64(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export async function hmacHex(algorithm: 'SHA-256' | 'SHA-512', secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: algorithm }, false, ['sign']);
  return toHex(await crypto.subtle.sign('HMAC', key, enc.encode(message)));
}

/** Constant-time comparison of two hex strings. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Paystack signs the raw request body with HMAC-SHA512 using the secret key. */
export async function verifyPaystackSignature(rawBody: string, signature: string | null, secret: string) {
  if (!signature) return false;
  return safeEqual(await hmacHex('SHA-512', secret, rawBody), signature.toLowerCase());
}

export async function sha256Hex(message: string): Promise<string> {
  return toHex(await crypto.subtle.digest('SHA-256', enc.encode(message)));
}

/** AES-256-GCM. keyB64 is 32 random bytes in base64. Output: base64(iv | ciphertext). */
export async function encryptText(plain: string, keyB64: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', fromBase64(keyB64), 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(plain)));
  const out = new Uint8Array(iv.length + ct.length);
  out.set(iv);
  out.set(ct, iv.length);
  return toBase64(out);
}

export async function decryptText(cipherB64: string, keyB64: string): Promise<string> {
  const data = fromBase64(cipherB64);
  const key = await crypto.subtle.importKey('raw', fromBase64(keyB64), 'AES-GCM', false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.slice(0, 12) }, key, data.slice(12));
  return new TextDecoder().decode(plain);
}

/** GHA-123456789-0, whatever spacing or case the person typed. Null when invalid. */
export function normalizeGhanaCard(input: string): string | null {
  const digits = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const m = /^GHA(\d{9})(\d)$/.exec(digits);
  return m ? `GHA-${m[1]}-${m[2]}` : null;
}
