/**
 * Rent Alert engine rules: pure functions shared by the mobile background tasks,
 * the server and tests. No platform APIs in here.
 *
 * How it fits together on device:
 *  - The app keeps a cache of nearby "fence candidates" (from the `fence_candidates` RPC).
 *  - iOS: up to 19 candidates become OS geofences + 1 large "refresh" fence (20 = iOS cap).
 *    The OS relaunches the app on geofence events even when it was terminated.
 *  - Android: the OS does not relaunch a terminated app for geofence events, so background
 *    alerts run off a location foreground service; every location update is checked
 *    against the cached candidates with `nearbyHits`.
 *  - Either path calls `decideAlert` before showing a notification.
 */
import { distanceMeters, formatDistance } from './geo';
import type { LatLng, PropertyTypeKey } from './ghana';
import { propertyTypeLabel } from './ghana';
import { formatGhs } from './money';

const DAY_MS = 24 * 60 * 60 * 1000;

export const ALERT_RULES = {
  /** The same listing alerts at most once in this window. */
  cooldownMs: 7 * DAY_MS,
  iosMaxRegions: 20,
  listingFenceLimit: 19,
  /** Large fence around the user; exiting it triggers a candidate refresh. */
  refreshFenceRadiusM: 2000,
  /** Re-fetch candidates once the user is this far from where they were last fetched. */
  refetchDistanceM: 1500,
  /** Or when the cache is older than this. */
  candidateMaxAgeMs: 6 * 60 * 60 * 1000,
  /** Search radius for candidates on the server. */
  candidateSearchRadiusM: 5000,
  /** Above this speed (~25 km/h) we treat the user as driving. */
  drivingSpeedMps: 7,
  /** Featured listings are ranked as if they were this fraction of their real distance. */
  featuredDistanceFactor: 0.7,
} as const;

export const RADIUS_PRESETS = {
  walking: [150, 300] as const,
  driving: [400, 800] as const,
  premiumMax: 2000,
};

export type AlertPrefs = {
  enabled: boolean;
  /** Radius used while walking / stationary. */
  radiusM: number;
  /** Driving mode: continuous updates and a wider radius. */
  drivingMode: boolean;
  drivingRadiusM: number;
  /** "HH:MM" 24h local time; null disables quiet hours. */
  quietStart: string | null;
  quietEnd: string | null;
  maxPerDay: number;
  /** Empty = all types. */
  types: PropertyTypeKey[];
  minRentGhs: number | null;
  maxRentGhs: number | null;
};

export const DEFAULT_ALERT_PREFS: AlertPrefs = {
  enabled: true,
  radiusM: 300,
  drivingMode: false,
  drivingRadiusM: 600,
  quietStart: '22:00',
  quietEnd: '06:30',
  maxPerDay: 8,
  types: [],
  minRentGhs: null,
  maxRentGhs: null,
};

export type FenceCandidate = {
  id: string;
  latitude: number;
  longitude: number;
  rentGhs: number;
  advanceMonths: number;
  type: PropertyTypeKey;
  bedrooms: number | null;
  town: string | null;
  isFeatured: boolean;
  thumbUrl: string | null;
  /** Distance from the fetch centre, as returned by the server. */
  distanceM: number;
};

export type AlertHistoryEntry = { listingId: string; firedAt: number };

export type AlertBlockReason = 'disabled' | 'quiet_hours' | 'cooldown' | 'daily_cap' | 'filtered';
export type AlertDecision = { ok: true } | { ok: false; reason: AlertBlockReason };

export function minutesOfDay(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) throw new Error(`Invalid time "${hhmm}"`);
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) throw new Error(`Invalid time "${hhmm}"`);
  return h * 60 + min;
}

/** Quiet hours may wrap past midnight (22:00 → 06:30). Ghana is UTC+0 with no DST. */
export function isQuietTime(now: Date, start: string | null, end: string | null): boolean {
  if (!start || !end) return false;
  const s = minutesOfDay(start);
  const e = minutesOfDay(end);
  if (s === e) return false;
  const t = now.getHours() * 60 + now.getMinutes();
  return s < e ? t >= s && t < e : t >= s || t < e;
}

export function matchesPrefs(c: Pick<FenceCandidate, 'type' | 'rentGhs'>, prefs: AlertPrefs): boolean {
  if (prefs.types.length > 0 && !prefs.types.includes(c.type)) return false;
  if (prefs.minRentGhs != null && c.rentGhs < prefs.minRentGhs) return false;
  if (prefs.maxRentGhs != null && c.rentGhs > prefs.maxRentGhs) return false;
  return true;
}

export function decideAlert(input: {
  candidate: Pick<FenceCandidate, 'id' | 'type' | 'rentGhs'>;
  now: Date;
  history: AlertHistoryEntry[];
  prefs: AlertPrefs;
}): AlertDecision {
  const { candidate, now, history, prefs } = input;
  if (!prefs.enabled) return { ok: false, reason: 'disabled' };
  if (!matchesPrefs(candidate, prefs)) return { ok: false, reason: 'filtered' };
  const t = now.getTime();
  if (history.some((h) => h.listingId === candidate.id && t - h.firedAt < ALERT_RULES.cooldownMs)) {
    return { ok: false, reason: 'cooldown' };
  }
  if (isQuietTime(now, prefs.quietStart, prefs.quietEnd)) return { ok: false, reason: 'quiet_hours' };
  const firedToday = history.filter((h) => t - h.firedAt < DAY_MS).length;
  if (firedToday >= prefs.maxPerDay) return { ok: false, reason: 'daily_cap' };
  return { ok: true };
}

/** Drop history entries that can no longer affect any decision. */
export function pruneHistory(history: AlertHistoryEntry[], now: Date): AlertHistoryEntry[] {
  const cutoff = now.getTime() - ALERT_RULES.cooldownMs;
  return history.filter((h) => h.firedAt >= cutoff);
}

export function isDriving(prefs: AlertPrefs, speedMps?: number | null): boolean {
  return prefs.drivingMode || (speedMps != null && speedMps >= ALERT_RULES.drivingSpeedMps);
}

export function effectiveRadius(prefs: AlertPrefs, speedMps?: number | null): number {
  return isDriving(prefs, speedMps) ? prefs.drivingRadiusM : prefs.radiusM;
}

/** Choose which candidates get one of the scarce OS geofence slots. Featured listings win ties. */
export function selectFences(
  candidates: FenceCandidate[],
  prefs: AlertPrefs,
  limit: number = ALERT_RULES.listingFenceLimit,
): FenceCandidate[] {
  return candidates
    .filter((c) => matchesPrefs(c, prefs))
    .map((c) => ({ c, score: c.distanceM * (c.isFeatured ? ALERT_RULES.featuredDistanceFactor : 1) }))
    .sort((a, b) => a.score - b.score)
    .slice(0, limit)
    .map(({ c }) => c);
}

export const REFRESH_FENCE_ID = 'refresh';
export const listingFenceId = (listingId: string) => `listing:${listingId}`;
export const listingIdFromFence = (identifier: string | undefined | null): string | null =>
  identifier?.startsWith('listing:') ? identifier.slice('listing:'.length) : null;

export type FenceRegion = {
  identifier: string;
  latitude: number;
  longitude: number;
  radius: number;
  notifyOnEnter: boolean;
  notifyOnExit: boolean;
};

/** OS geofence regions: listing fences (enter) + one refresh fence around the user (exit). */
export function buildRegions(center: LatLng, fences: FenceCandidate[], radiusM: number): FenceRegion[] {
  const listingRegions = fences.slice(0, ALERT_RULES.listingFenceLimit).map((f) => ({
    identifier: listingFenceId(f.id),
    latitude: f.latitude,
    longitude: f.longitude,
    radius: radiusM,
    notifyOnEnter: true,
    notifyOnExit: false,
  }));
  return [
    ...listingRegions,
    {
      identifier: REFRESH_FENCE_ID,
      latitude: center.latitude,
      longitude: center.longitude,
      radius: ALERT_RULES.refreshFenceRadiusM,
      notifyOnEnter: false,
      notifyOnExit: true,
    },
  ];
}

export function needsRefetch(input: {
  lastCenter: LatLng | null;
  lastFetchedAt: number | null;
  position: LatLng;
  now: Date;
}): boolean {
  const { lastCenter, lastFetchedAt, position, now } = input;
  if (!lastCenter || lastFetchedAt == null) return true;
  if (now.getTime() - lastFetchedAt > ALERT_RULES.candidateMaxAgeMs) return true;
  return distanceMeters(lastCenter, position) > ALERT_RULES.refetchDistanceM;
}

/** Candidates within `radiusM` of the current position, nearest first (location-updates path). */
export function nearbyHits(
  position: LatLng,
  candidates: FenceCandidate[],
  radiusM: number,
): { candidate: FenceCandidate; distanceM: number }[] {
  return candidates
    .map((candidate) => ({ candidate, distanceM: distanceMeters(position, candidate) }))
    .filter((h) => h.distanceM <= radiusM)
    .sort((a, b) => a.distanceM - b.distanceM);
}

/** Notification copy, e.g. "₵900/mo · Chamber & hall" / "250 m away in Madina · 6 mos advance". */
export function alertCopy(c: FenceCandidate, distanceM: number): { title: string; body: string } {
  const title = `${formatGhs(c.rentGhs)}/mo · ${propertyTypeLabel(c.type, c.bedrooms)}`;
  const where = c.town ? ` in ${c.town}` : '';
  return {
    title,
    body: `${formatDistance(distanceM)} away${where}. Tap for photos and directions.`,
  };
}
