import { createDecipheriv } from 'node:crypto';

/**
 * Decrypts a Ghana Card number written by the submit-verification Edge Function:
 * base64(iv[12] | ciphertext | tag[16]), AES-256-GCM. Server side only.
 */
export function decryptCard(cipherB64: string | null): string | null {
  const keyB64 = process.env.VERIFICATION_KEY;
  if (!cipherB64 || !keyB64) return null;
  try {
    const data = Buffer.from(cipherB64, 'base64');
    const iv = data.subarray(0, 12);
    const tag = data.subarray(data.length - 16);
    const body = data.subarray(12, data.length - 16);
    const decipher = createDecipheriv('aes-256-gcm', Buffer.from(keyB64, 'base64'), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(body), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}
