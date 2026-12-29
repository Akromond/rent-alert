// Tests for logic that lives outside this package but must never break: Edge Function
// helpers (payments, identity, push wording), the admin decryption, speech text and the
// app's translations. All pure TypeScript, so they run here under Node.
import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { decryptCard } from '../../../../apps/admin/src/lib/crypto';
import { en } from '../../../../apps/mobile/src/i18n/en';
import { ee } from '../../../../apps/mobile/src/i18n/ee';
import { fat } from '../../../../apps/mobile/src/i18n/fat';
import { ga } from '../../../../apps/mobile/src/i18n/ga';
import { AVAILABLE_LANG_CODES, normalizeAvailableLang } from '../../../../apps/mobile/src/i18n/language-config';
import { tw } from '../../../../apps/mobile/src/i18n/tw';
import { coverage, translate } from '../../../../apps/mobile/src/i18n/translate';
import {
  decryptText,
  encryptText,
  hmacHex,
  normalizeGhanaCard,
  verifyPaystackSignature,
} from '../../../../supabase/functions/_shared/crypto';
import { namesMatch, sandboxCheck } from '../../../../supabase/functions/_shared/identity';
import { renderPush } from '../../../../supabase/functions/_shared/push-copy';
import { smsCode } from '../../../../supabase/functions/_shared/sms-copy';
import { forSpeech } from '../speech';

const LONG_DASH = new RegExp(`[${String.fromCharCode(0x2013, 0x2014)}]`);
const KEY = Buffer.alloc(32, 7).toString('base64');

describe('payments', () => {
  it('accepts a genuine Paystack signature and rejects tampering', async () => {
    const body = JSON.stringify({ event: 'charge.success', data: { reference: 'ra_1', amount: 2500 } });
    const sig = createHmac('sha512', 'sk_test_secret').update(body).digest('hex');
    expect(await verifyPaystackSignature(body, sig, 'sk_test_secret')).toBe(true);
    expect(await verifyPaystackSignature(body.replace('2500', '1'), sig, 'sk_test_secret')).toBe(false);
    expect(await verifyPaystackSignature(body, null, 'sk_test_secret')).toBe(false);
    expect(await hmacHex('SHA-512', 'sk_test_secret', body)).toBe(sig);
  });
});

describe('Ghana Card', () => {
  it('normalises what people type', () => {
    expect(normalizeGhanaCard('gha 123456789 0')).toBe('GHA-123456789-0');
    expect(normalizeGhanaCard('GHA-123456789-0')).toBe('GHA-123456789-0');
    expect(normalizeGhanaCard('GHA-12345-0')).toBeNull();
  });

  it('encrypts so that only the server and the admin console can read it', async () => {
    const cipher = await encryptText('GHA-123456789-0', KEY);
    expect(cipher).not.toContain('123456789');
    expect(await decryptText(cipher, KEY)).toBe('GHA-123456789-0');
    process.env.VERIFICATION_KEY = KEY;
    expect(decryptCard(cipher)).toBe('GHA-123456789-0');
    process.env.VERIFICATION_KEY = Buffer.alloc(32, 9).toString('base64');
    expect(decryptCard(cipher)).toBeNull();
  });

  it('approves only when the register name is the person who typed it', () => {
    expect(namesMatch('Adjoa Frimpong', 'ADJOA SERWAA FRIMPONG')).toBe(true);
    expect(namesMatch('frimpong adjoa', 'Adjoa Frimpong')).toBe(true);
    expect(namesMatch('Selorm Agbéko', 'SELORM AGBEKO')).toBe(true);
    expect(namesMatch('Adjoa Frimpong', 'Kofi Frimpong')).toBe(false);
    expect(namesMatch('Adjoa', 'Adjoa Frimpong')).toBe(false);
    expect(namesMatch('Adjoa Frimpong', null)).toBe(false);
  });

  it('has a sandbox for local testing only', () => {
    expect(sandboxCheck('GHA-000000000-0', 'Yaw Asante').result).toBe('no_match');
    const ok = sandboxCheck('GHA-123456789-0', 'Yaw Asante');
    expect(ok.result).toBe('match');
    expect(ok.fullName).toBe('Yaw Asante');
  });
});

describe('push wording', () => {
  const match = { kind: 'saved_search_match', data: { listing_id: 'L1', rent_ghs: 900, type: 'chamber_hall', town: 'Madina', search_name: 'Near work' } };

  it('links each notification to the right screen', () => {
    expect(renderPush(match, 'en')).toMatchObject({ url: 'rentalert://listing/L1', channel: 'alerts', title: '₵900/mo · Chamber and hall' });
    expect(renderPush({ kind: 'message', data: { conversation_id: 'C1', sender_name: 'Kwame', preview: 'Hi' } }, 'en')).toMatchObject({ url: 'rentalert://chat/C1', channel: 'messages', title: 'Kwame' });
    expect(renderPush({ kind: 'nonsense', data: {} }, 'en')).toBeNull();
  });

  it('speaks the person’s language and falls back to English line by line', () => {
    expect(renderPush(match, 'tw')?.title).toBe('₵900/ɔsram · Chamber ne hall');
    expect(renderPush({ kind: 'payment_success', data: { kind: 'boost', days: 7 } }, 'tw')?.title).toBe('Payment received');
    expect(renderPush(match, 'ga')?.title).toBe('₵900/mo · Chamber and hall');
  });

  it('sends the sign-in code in the chosen language', () => {
    expect(smsCode('en', '123456')).toContain('123456');
    expect(smsCode('tw', '123456')).toMatch(/^Wo Rent Alert code ne 123456/);
    expect(smsCode('ee', '123456')).toBe(smsCode('en', '123456'));
  });
});

describe('speech', () => {
  it('reads money as words every voice can say', () => {
    expect(forSpeech('₵1,300 a month', 'en')).toBe('1300 cedis a month');
    expect(forSpeech('₵1.3k', 'tw')).toBe('1300 sidi');
    expect(forSpeech('No money here', 'en')).toBe('No money here');
  });
});

describe('translations', () => {
  type Tree = Record<string, unknown>;
  const flatten = (node: unknown, prefix = '', out: Record<string, string> = {}) => {
    for (const [k, v] of Object.entries((node ?? {}) as Tree)) {
      const key = prefix ? `${prefix}.${k}` : k;
      if (typeof v === 'string') out[key] = v;
      else flatten(v, key, out);
    }
    return out;
  };
  const english = flatten(en);
  const langs = { tw, fat, ga, ee };
  const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();

  it.each(Object.entries(langs))('%s keeps every {placeholder} and only uses real keys', (_name, dict) => {
    for (const [key, text] of Object.entries(flatten(dict))) {
      expect(english[key], `unknown key ${key}`).toBeDefined();
      expect(holes(text), key).toBe(holes(english[key]!));
    }
  });

  it('never uses long dashes in any language', () => {
    for (const dict of [en, ...Object.values(langs)]) {
      for (const [key, text] of Object.entries(flatten(dict))) expect(text, key).not.toMatch(LONG_DASH);
    }
  });

  it('has complete copy for every language advertised as available', () => {
    for (const lang of AVAILABLE_LANG_CODES) {
      expect(coverage(lang), `${lang} must translate every English sentence`).toBe(1);
    }
  });

  it('changes visible copy and preserves parameters in every available language', () => {
    expect(translate('tw', 'common.continue')).toBe('Toa so');
    expect(translate('fat', 'common.continue')).toBe('Toa do');
    expect(translate('ga', 'common.continue')).toBe('Yaa nɔ');
    expect(translate('ee', 'common.continue')).toBe('Yi edzi');
    for (const lang of ['tw', 'fat', 'ga', 'ee'] as const) {
      expect(translate(lang, 'common.continue')).not.toBe(translate('en', 'common.continue'));
    }
    expect(translate('tw', 'home.placesNear', { count: 2 })).toBe('dan a ɛwɔ hɔ ma hayaa');
    expect(translate('tw', 'auth.codeBody', { phone: '+233 24 000 0010' })).toContain('+233 24 000 0010');
    expect(translate('en', 'home.placesNear', { count: 1 })).toBe('place for rent');
    expect(translate('en', 'home.placesNear', { count: 2 })).toBe('places for rent');
  });

  it('normalizes unsupported persisted languages to English and keeps complete languages', () => {
    expect(normalizeAvailableLang('en')).toBe('en');
    expect(normalizeAvailableLang('tw')).toBe('tw');
    expect(normalizeAvailableLang('fat')).toBe('fat');
    expect(normalizeAvailableLang('ga')).toBe('ga');
    expect(normalizeAvailableLang('ee')).toBe('ee');
    expect(normalizeAvailableLang('unknown')).toBe('en');
  });
});
