import { describe, expect, it } from 'vitest';
import {
  ALERT_RULES,
  alertCopy,
  buildRegions,
  decideAlert,
  DEFAULT_ALERT_PREFS,
  distanceMeters,
  effectiveRadius,
  formatDistance,
  formatGhs,
  isQuietTime,
  listingIdFromFence,
  listingInputSchema,
  moveInCost,
  nearbyHits,
  needsRefetch,
  normalizeDigitalAddress,
  normalizeGhanaCard,
  normalizeGhanaPhone,
  propertyInputSchema,
  propertyTypeLabel,
  pruneHistory,
  REFRESH_FENCE_ID,
  selectFences,
  type AlertPrefs,
  type FenceCandidate,
} from '../index';

const at = (h: number, m = 0) => new Date(2026, 10, 30, h, m);
const DAY = 24 * 60 * 60 * 1000;

const candidate = (over: Partial<FenceCandidate> = {}): FenceCandidate => ({
  id: 'a',
  latitude: 5.6037,
  longitude: -0.187,
  rentGhs: 900,
  advanceMonths: 6,
  type: 'chamber_hall',
  bedrooms: null,
  town: 'Madina',
  isFeatured: false,
  thumbUrl: null,
  distanceM: 100,
  ...over,
});

describe('money', () => {
  it('formats cedis with grouping and pesewas only when present', () => {
    expect(formatGhs(1200)).toBe('₵1,200');
    expect(formatGhs(1250.5)).toBe('₵1,250.50');
    expect(formatGhs(850)).toBe('₵850');
    expect(formatGhs(15400, { compact: true })).toBe('₵15.4k');
    expect(formatGhs(2000, { compact: true })).toBe('₵2k');
    expect(formatGhs(1_500_000, { compact: true })).toBe('₵1.5m');
  });

  it('computes move-in cost as rent × advance + deposit', () => {
    expect(moveInCost({ rentGhs: 900, advanceMonths: 12, depositGhs: 500 })).toEqual({
      monthlyRent: 900,
      advanceMonths: 12,
      advanceTotal: 10800,
      deposit: 500,
      total: 11300,
    });
    expect(moveInCost({ rentGhs: 450.5, advanceMonths: 6 }).total).toBe(2703);
  });
});

describe('geo', () => {
  it('measures distance between Accra and Kumasi (~200 km)', () => {
    const d = distanceMeters({ latitude: 5.6037, longitude: -0.187 }, { latitude: 6.6885, longitude: -1.6244 });
    expect(d).toBeGreaterThan(195_000);
    expect(d).toBeLessThan(205_000);
  });

  it('formats distances for humans', () => {
    expect(formatDistance(83)).toBe('80 m');
    expect(formatDistance(3)).toBe('10 m');
    expect(formatDistance(1234)).toBe('1.2 km');
    expect(formatDistance(2000)).toBe('2 km');
    expect(formatDistance(14_600)).toBe('15 km');
  });
});

describe('ghana validation', () => {
  it('normalises Ghana mobile numbers to E.164', () => {
    expect(normalizeGhanaPhone('024 123 4567')).toBe('+233241234567');
    expect(normalizeGhanaPhone('+233 55 123 4567')).toBe('+233551234567');
    expect(normalizeGhanaPhone('233201234567')).toBe('+233201234567');
    expect(normalizeGhanaPhone('0301234567')).toBeNull(); // landline prefix
    expect(normalizeGhanaPhone('02412345')).toBeNull();
  });

  it('normalises Ghana Card and digital addresses', () => {
    expect(normalizeGhanaCard('gha 123456789 0')).toBe('GHA-123456789-0');
    expect(normalizeDigitalAddress('ga1838164')).toBe('GA-183-8164');
    expect(normalizeDigitalAddress('AK-0485-9323')).toBe('AK-0485-9323');
  });

  it('rejects property pins outside Ghana', () => {
    const base = { name: 'Adom Villa', region: 'greater_accra', town: 'Madina' } as const;
    expect(propertyInputSchema.safeParse({ ...base, latitude: 5.67, longitude: -0.17 }).success).toBe(true);
    expect(propertyInputSchema.safeParse({ ...base, latitude: 6.45, longitude: 3.39 }).success).toBe(false); // Lagos
  });

  it('requires bedrooms for apartments and houses', () => {
    const base = {
      type: 'apartment',
      bedrooms: null,
      bathrooms: 1,
      rentGhs: 2500,
      advanceMonths: 12,
      depositGhs: null,
      amenities: ['walled_gated'],
      description: 'Bright two-bedroom flat close to the main road with good water flow.',
      availableFrom: null,
    };
    expect(listingInputSchema.safeParse(base).success).toBe(false);
    expect(listingInputSchema.safeParse({ ...base, bedrooms: 2 }).success).toBe(true);
    expect(listingInputSchema.safeParse({ ...base, bedrooms: 2, advanceMonths: 7 }).success).toBe(false);
  });

  it('labels property types the Ghanaian way', () => {
    expect(propertyTypeLabel('chamber_hall_sc')).toBe('Chamber & hall self-contained');
    expect(propertyTypeLabel('apartment', 2)).toBe('2-bed apartment');
  });
});

describe('alert rules', () => {
  const prefs: AlertPrefs = { ...DEFAULT_ALERT_PREFS, quietStart: '22:00', quietEnd: '06:30', maxPerDay: 3 };

  it('handles quiet hours that wrap past midnight', () => {
    expect(isQuietTime(at(23), '22:00', '06:30')).toBe(true);
    expect(isQuietTime(at(3), '22:00', '06:30')).toBe(true);
    expect(isQuietTime(at(6, 30), '22:00', '06:30')).toBe(false);
    expect(isQuietTime(at(13), '12:00', '14:00')).toBe(true);
    expect(isQuietTime(at(13), null, null)).toBe(false);
  });

  it('allows a fresh alert in the daytime', () => {
    expect(decideAlert({ candidate: candidate(), now: at(10), history: [], prefs })).toEqual({ ok: true });
  });

  it('blocks repeat alerts for the same listing within 7 days', () => {
    const now = at(10);
    const history = [{ listingId: 'a', firedAt: now.getTime() - 3 * DAY }];
    expect(decideAlert({ candidate: candidate(), now, history, prefs })).toEqual({ ok: false, reason: 'cooldown' });
    const old = [{ listingId: 'a', firedAt: now.getTime() - 8 * DAY }];
    expect(decideAlert({ candidate: candidate(), now, history: old, prefs }).ok).toBe(true);
  });

  it('respects quiet hours, daily cap, filters and the master switch', () => {
    expect(decideAlert({ candidate: candidate(), now: at(23), history: [], prefs })).toEqual({
      ok: false,
      reason: 'quiet_hours',
    });
    const now = at(10);
    const history = ['x', 'y', 'z'].map((id) => ({ listingId: id, firedAt: now.getTime() - 60_000 }));
    expect(decideAlert({ candidate: candidate(), now, history, prefs })).toEqual({ ok: false, reason: 'daily_cap' });
    expect(
      decideAlert({ candidate: candidate({ rentGhs: 5000 }), now, history: [], prefs: { ...prefs, maxRentGhs: 2000 } }),
    ).toEqual({ ok: false, reason: 'filtered' });
    expect(decideAlert({ candidate: candidate(), now, history: [], prefs: { ...prefs, enabled: false } })).toEqual({
      ok: false,
      reason: 'disabled',
    });
  });

  it('prunes history older than the cooldown', () => {
    const now = at(10);
    const history = [
      { listingId: 'old', firedAt: now.getTime() - 9 * DAY },
      { listingId: 'new', firedAt: now.getTime() - DAY },
    ];
    expect(pruneHistory(history, now).map((h) => h.listingId)).toEqual(['new']);
  });

  it('widens the radius when driving', () => {
    expect(effectiveRadius(prefs)).toBe(prefs.radiusM);
    expect(effectiveRadius(prefs, 12)).toBe(prefs.drivingRadiusM);
    expect(effectiveRadius({ ...prefs, drivingMode: true }, 0)).toBe(prefs.drivingRadiusM);
  });

  it('gives featured listings priority for scarce geofence slots, within the 19-fence cap', () => {
    const list = [
      candidate({ id: 'near', distanceM: 200 }),
      candidate({ id: 'featured', distanceM: 250, isFeatured: true }),
      ...Array.from({ length: 30 }, (_, i) => candidate({ id: `f${i}`, distanceM: 1000 + i })),
    ];
    const picked = selectFences(list, prefs);
    expect(picked).toHaveLength(ALERT_RULES.listingFenceLimit);
    expect(picked[0]?.id).toBe('featured');
    expect(picked[1]?.id).toBe('near');
  });

  it('builds 19 listing fences + 1 refresh fence, never exceeding the iOS limit', () => {
    const fences = Array.from({ length: 25 }, (_, i) => candidate({ id: `l${i}` }));
    const regions = buildRegions({ latitude: 5.6, longitude: -0.18 }, fences, 300);
    expect(regions).toHaveLength(ALERT_RULES.iosMaxRegions);
    const refresh = regions.at(-1)!;
    expect(refresh.identifier).toBe(REFRESH_FENCE_ID);
    expect(refresh.notifyOnExit).toBe(true);
    expect(refresh.notifyOnEnter).toBe(false);
    expect(listingIdFromFence(regions[0]!.identifier)).toBe('l0');
    expect(listingIdFromFence(REFRESH_FENCE_ID)).toBeNull();
  });

  it('refetches candidates when moved far or cache is stale', () => {
    const c = { latitude: 5.6037, longitude: -0.187 };
    const now = at(10);
    expect(needsRefetch({ lastCenter: null, lastFetchedAt: null, position: c, now })).toBe(true);
    expect(needsRefetch({ lastCenter: c, lastFetchedAt: now.getTime(), position: c, now })).toBe(false);
    const far = { latitude: 5.63, longitude: -0.187 }; // ~2.9 km north
    expect(needsRefetch({ lastCenter: c, lastFetchedAt: now.getTime(), position: far, now })).toBe(true);
    expect(needsRefetch({ lastCenter: c, lastFetchedAt: now.getTime() - 7 * 3600_000, position: c, now })).toBe(true);
  });

  it('finds hits within the radius, nearest first, and writes clear copy', () => {
    const pos = { latitude: 5.6037, longitude: -0.187 };
    const hits = nearbyHits(
      pos,
      [
        candidate({ id: 'b', latitude: 5.6055, longitude: -0.187 }), // ~200 m
        candidate({ id: 'c', latitude: 5.6046, longitude: -0.187 }), // ~100 m
        candidate({ id: 'd', latitude: 5.62, longitude: -0.187 }), // ~1.8 km
      ],
      300,
    );
    expect(hits.map((h) => h.candidate.id)).toEqual(['c', 'b']);
    const copy = alertCopy(hits[0]!.candidate, hits[0]!.distanceM);
    expect(copy.title).toBe('₵900/mo · Chamber & hall');
    expect(copy.body).toBe('100 m away in Madina. Tap for photos and directions.');
  });
});
