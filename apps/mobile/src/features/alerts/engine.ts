import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ALERT_RULES,
  DEFAULT_ALERT_PREFS,
  buildRegions,
  decideAlert,
  distanceMeters,
  effectiveRadius,
  formatDistance,
  formatGhs,
  isDriving,
  nearbyHits,
  needsRefetch,
  pruneHistory,
  selectFences,
  type AlertHistoryEntry,
  type AlertPrefs,
  type FenceCandidate,
  type LatLng,
  type PropertyTypeKey,
} from '@rent-alert/shared';
import * as Location from 'expo-location';
import { Platform } from 'react-native';
import { readComfortSnapshot } from '@/features/comfort/store';
import { typeLabel } from '@/features/listings/labels';
import { showLocalAlert } from '@/features/notifications';
import { speakKey } from '@/features/voice';
import { translate } from '@/i18n';
import type { Lang } from '@/i18n/languages';
import { storageUrl, supabase } from '@/lib/supabase';

/**
 * The Rent Alert engine. Runs in the app and in background tasks (no React here).
 *
 * iOS: the nearest matching listings are OS geofences (the OS wakes the app even when it
 * is closed), plus a large "refresh" fence around the person; leaving it fetches the next
 * set. In driving mode, location updates also run for faster alerts at speed.
 *
 * Android: geofences while the app is alive, and a low-power location service with a
 * small "Rent Alert is on" notification so alerts keep working when the app is closed
 * (Android does not relaunch a closed app for geofences).
 */
export const GEOFENCE_TASK = 'rent-alert.geofences';
export const LOCATION_TASK = 'rent-alert.location';

const CACHE_KEY = 'rent-alert.alerts.cache';
const HISTORY_KEY = 'rent-alert.alerts.history';

type Cache = { center: LatLng; fetchedAt: number; candidates: FenceCandidate[]; prefs: AlertPrefs };

async function readJSON<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
const writeJSON = (key: string, value: unknown) => AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => {});

// ---------------------------------------------------------------------------
// Preferences
// ---------------------------------------------------------------------------
export async function fetchPrefs(): Promise<AlertPrefs> {
  const { data } = await supabase.from('alert_prefs').select('*').maybeSingle();
  if (!data) return DEFAULT_ALERT_PREFS;
  return {
    enabled: data.enabled,
    radiusM: data.radius_m,
    drivingMode: data.driving_mode,
    drivingRadiusM: data.driving_radius_m,
    quietStart: data.quiet_start ? data.quiet_start.slice(0, 5) : null,
    quietEnd: data.quiet_end ? data.quiet_end.slice(0, 5) : null,
    maxPerDay: data.max_per_day,
    types: (data.types ?? []) as PropertyTypeKey[],
    minRentGhs: data.min_rent,
    maxRentGhs: data.max_rent,
  };
}

export async function savePrefs(p: AlertPrefs) {
  const uid = (await supabase.auth.getSession()).data.session?.user.id;
  if (!uid) throw new Error('not signed in');
  const { error } = await supabase.from('alert_prefs').upsert({
    user_id: uid,
    enabled: p.enabled,
    radius_m: p.radiusM,
    driving_mode: p.drivingMode,
    driving_radius_m: p.drivingRadiusM,
    quiet_start: p.quietStart,
    quiet_end: p.quietEnd,
    max_per_day: p.maxPerDay,
    types: p.types,
    min_rent: p.minRentGhs,
    max_rent: p.maxRentGhs,
  });
  if (error) throw error;
  const cache = await readJSON<Cache>(CACHE_KEY);
  if (cache) await writeJSON(CACHE_KEY, { ...cache, prefs: p });
}

// ---------------------------------------------------------------------------
// Candidates
// ---------------------------------------------------------------------------
async function refreshCandidates(center: LatLng, prefs: AlertPrefs): Promise<Cache> {
  const { data, error } = await supabase.rpc('fence_candidates', {
    p_lat: center.latitude,
    p_lng: center.longitude,
    p_radius_m: ALERT_RULES.candidateSearchRadiusM,
    p_limit: 60,
  });
  if (error) throw error;
  const candidates: FenceCandidate[] = (data ?? []).map((r) => ({
    id: r.id,
    latitude: r.latitude,
    longitude: r.longitude,
    rentGhs: Number(r.rent_ghs),
    advanceMonths: r.advance_months,
    type: r.type,
    bedrooms: r.bedrooms,
    town: r.town,
    isFeatured: r.is_featured,
    thumbUrl: storageUrl(r.cover_photo_path, { width: 240 }),
    distanceM: r.distance_m,
  }));
  const cache: Cache = { center, fetchedAt: Date.now(), candidates, prefs };
  await writeJSON(CACHE_KEY, cache);
  return cache;
}

async function currentPosition(): Promise<LatLng | null> {
  const last = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000 }).catch(() => null);
  if (last) return { latitude: last.coords.latitude, longitude: last.coords.longitude };
  const fresh = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).catch(() => null);
  return fresh ? { latitude: fresh.coords.latitude, longitude: fresh.coords.longitude } : null;
}

async function registerGeofences(cache: Cache) {
  const radius = cache.prefs.radiusM;
  const fences = selectFences(cache.candidates, cache.prefs);
  const regions = buildRegions(cache.center, fences, radius);
  await Location.startGeofencingAsync(GEOFENCE_TASK, regions);
}

// ---------------------------------------------------------------------------
// Firing an alert
// ---------------------------------------------------------------------------
async function fire(candidate: FenceCandidate, distanceM: number, source: 'geofence' | 'location', prefs: AlertPrefs) {
  const now = new Date();
  const history = pruneHistory((await readJSON<AlertHistoryEntry[]>(HISTORY_KEY)) ?? [], now);
  const decision = decideAlert({ candidate, now, history, prefs });
  if (!decision.ok) return false;
  await writeJSON(HISTORY_KEY, [...history, { listingId: candidate.id, firedAt: now.getTime() }]);

  const comfort = await readComfortSnapshot();
  const lang: Lang = comfort.language;
  const t = (key: Parameters<typeof translate>[1], params?: Parameters<typeof translate>[2]) => translate(lang, key, params);
  const params = {
    rent: formatGhs(candidate.rentGhs),
    type: typeLabel(t, candidate.type, candidate.bedrooms),
    distance: formatDistance(distanceM),
    town: candidate.town ?? '',
  };
  await showLocalAlert({
    title: t('notify.alertTitle', params),
    body: t('notify.alertBody', params),
    url: `rentalert://listing/${candidate.id}`,
    lang,
    data: { kind: 'proximity', listingId: candidate.id, distanceM: Math.round(distanceM) },
  });
  if (comfort.voiceAlerts) {
    // Best effort: speaks over the notification chime when the phone allows background audio.
    void speakKey(lang, 'notify.alertSpoken', params).catch(() => {});
  }
  void supabase
    .from('alert_events')
    .insert({
      user_id: (await supabase.auth.getSession()).data.session?.user.id ?? '',
      listing_id: candidate.id,
      source,
      distance_m: Math.round(distanceM),
    })
    .then(() => undefined, () => undefined);
  return true;
}

/** A position update (Android service, iOS driving mode). */
export async function handlePosition(position: LatLng, speedMps: number | null) {
  let cache = await readJSON<Cache>(CACHE_KEY);
  const prefs = cache?.prefs ?? (await fetchPrefs());
  if (!prefs.enabled) return;
  if (!cache || needsRefetch({ lastCenter: cache.center, lastFetchedAt: cache.fetchedAt, position, now: new Date() })) {
    try {
      cache = await refreshCandidates(position, prefs);
      if (Platform.OS === 'ios') await registerGeofences(cache).catch(() => {});
    } catch {
      if (!cache) return;
    }
  }
  const hits = nearbyHits(position, cache.candidates, effectiveRadius(prefs, speedMps));
  for (const hit of hits) {
    // One alert per update keeps it calm, even on a busy street.
    if (await fire(hit.candidate, hit.distanceM, 'location', prefs)) break;
  }
}

/** A geofence event (enter a listing fence, or leave the refresh fence). */
export async function handleGeofence(identifier: string, entered: boolean) {
  const cache = await readJSON<Cache>(CACHE_KEY);
  const prefs = cache?.prefs ?? (await fetchPrefs());
  if (identifier === 'refresh') {
    if (entered) return;
    const position = await currentPosition();
    if (!position) return;
    try {
      const next = await refreshCandidates(position, prefs);
      await registerGeofences(next);
    } catch {
      // Next refresh-fence exit or app launch tries again.
    }
    return;
  }
  if (!entered || !cache) return;
  const id = identifier.startsWith('listing:') ? identifier.slice(8) : null;
  const candidate = cache.candidates.find((c) => c.id === id);
  if (!candidate) return;
  const position = await currentPosition();
  const distance = position ? distanceMeters(position, candidate) : prefs.radiusM;
  await fire(candidate, distance, 'geofence', prefs);
}

// ---------------------------------------------------------------------------
// Start / stop
// ---------------------------------------------------------------------------
async function stopTasks() {
  if (await Location.hasStartedGeofencingAsync(GEOFENCE_TASK).catch(() => false)) {
    await Location.stopGeofencingAsync(GEOFENCE_TASK).catch(() => {});
  }
  if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(() => false)) {
    await Location.stopLocationUpdatesAsync(LOCATION_TASK).catch(() => {});
  }
}

export async function stopAlerts() {
  await stopTasks();
}

/**
 * Start (or restart with new settings). Needs "all the time" location permission for
 * alerts while the app is closed; without it, alerts only fire while the app is open.
 */
export async function startAlerts() {
  const prefs = await fetchPrefs();
  if (!prefs.enabled) {
    await stopTasks();
    return 'off' as const;
  }
  const bg = await Location.getBackgroundPermissionsAsync();
  const position = await currentPosition();
  if (!position) return 'no-location' as const;
  const cache = await refreshCandidates(position, prefs);
  if (bg.status !== 'granted') return 'foreground-only' as const;

  await registerGeofences(cache);
  const comfort = await readComfortSnapshot();
  const driving = isDriving(prefs, null);
  if (Platform.OS === 'android') {
    await Location.startLocationUpdatesAsync(LOCATION_TASK, {
      accuracy: Location.Accuracy.Balanced,
      distanceInterval: driving ? 60 : 120,
      timeInterval: driving ? 15_000 : 60_000,
      deferredUpdatesInterval: driving ? 15_000 : 60_000,
      foregroundService: {
        notificationTitle: translate(comfort.language, 'notify.drivingTitle'),
        notificationBody: translate(comfort.language, 'notify.drivingBody'),
        notificationColor: '#B84F2A',
        killServiceOnDestroy: false,
      },
    });
  } else if (driving) {
    await Location.startLocationUpdatesAsync(LOCATION_TASK, {
      accuracy: Location.Accuracy.Balanced,
      distanceInterval: 60,
      activityType: Location.ActivityType.AutomotiveNavigation,
      pausesUpdatesAutomatically: true,
      showsBackgroundLocationIndicator: true,
    });
  } else if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(() => false)) {
    await Location.stopLocationUpdatesAsync(LOCATION_TASK).catch(() => {});
  }
  return 'on' as const;
}

/** While the app is open, check the live position too (covers foreground-only permission). */
export async function checkNow(position: LatLng, speed: number | null) {
  await handlePosition(position, speed).catch(() => {});
}

/** Called when someone opens a proximity alert. */
export function onAlertOpened(data: Record<string, unknown>) {
  const id = typeof data.listingId === 'string' ? data.listingId : null;
  if (!id) return;
  void supabase
    .from('alert_events')
    .update({ opened_at: new Date().toISOString() })
    .eq('listing_id', id)
    .is('opened_at', null)
    .then(() => undefined, () => undefined);
  void supabase.rpc('record_lead', { p_listing_id: id, p_kind: 'alert_open' }).then(() => undefined, () => undefined);
}

/** Show a sample alert so people know what to expect. */
export async function sendTestAlert() {
  const comfort = await readComfortSnapshot();
  await showLocalAlert({
    title: translate(comfort.language, 'notify.testTitle'),
    body: translate(comfort.language, 'notify.testBody'),
    url: 'rentalert://',
    lang: comfort.language,
  });
  if (comfort.voiceAlerts) void speakKey(comfort.language, 'notify.testBody');
}
