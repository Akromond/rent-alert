// Ghana Card checks by biometric verification (L.I. 2523): the person's card number (PIN)
// and a live selfie are matched against the National Identity Register through a provider
// certified for the NIA Identity Verification Services platform. Pure helpers are exported
// for unit tests; the provider call itself lives in the Edge Function.

export type MatchResult = 'match' | 'no_match' | 'error' | 'unavailable';
export type IdentityCheck = {
  result: MatchResult;
  provider: string;
  reference?: string;
  score?: number;
  fullName?: string;
};

const clean = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toUpperCase()
    .replace(/[^A-Z\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1);

/**
 * True when the name typed by the landlord is the person on the register: every word typed
 * appears in the register name, in any order (people often drop a middle name).
 */
export function namesMatch(typed: string, register: string | undefined | null): boolean {
  if (!register) return false;
  const want = clean(typed);
  const have = new Set(clean(register));
  return want.length >= 2 && want.every((w) => have.has(w));
}

/**
 * Local and staging only. PIN GHA-000000000-0 never matches; any other PIN matches and
 * returns the typed name, so the whole flow can be tested without a provider contract.
 */
export function sandboxCheck(pin: string, typedName: string): IdentityCheck {
  if (pin === 'GHA-000000000-0') return { result: 'no_match', provider: 'sandbox', reference: 'sandbox-no-match', score: 12 };
  return { result: 'match', provider: 'sandbox', reference: `sandbox-${Date.now()}`, score: 97.5, fullName: typedName };
}
