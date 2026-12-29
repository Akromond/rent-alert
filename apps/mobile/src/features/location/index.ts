import AsyncStorage from '@react-native-async-storage/async-storage';
import { GHANA_CENTER, type LatLng } from '@rent-alert/shared';
import * as Location from 'expo-location';
import { useEffect } from 'react';
import { create } from 'zustand';

export type LocationStatus = 'unknown' | 'granted' | 'denied';

type LocationState = {
  coords: LatLng | null;
  speed: number | null;
  status: LocationStatus;
  place: string | null;
};

export const useLocation = create<LocationState>(() => ({ coords: null, speed: null, status: 'unknown', place: null }));

const LAST_KEY = 'rent-alert.last-location';

async function remember(coords: LatLng) {
  await AsyncStorage.setItem(LAST_KEY, JSON.stringify({ ...coords, at: Date.now() })).catch(() => {});
}

export async function lastKnown(): Promise<LatLng | null> {
  try {
    const raw = await AsyncStorage.getItem(LAST_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as LatLng;
    return Number.isFinite(v.latitude) && Number.isFinite(v.longitude) ? v : null;
  } catch {
    return null;
  }
}

export async function checkForeground(): Promise<LocationStatus> {
  const { status } = await Location.getForegroundPermissionsAsync();
  const s: LocationStatus = status === 'granted' ? 'granted' : status === 'denied' ? 'denied' : 'unknown';
  useLocation.setState({ status: s });
  return s;
}

export async function requestForeground(): Promise<boolean> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  useLocation.setState({ status: status === 'granted' ? 'granted' : 'denied' });
  return status === 'granted';
}

export async function hasBackground(): Promise<boolean> {
  const { status } = await Location.getBackgroundPermissionsAsync();
  return status === 'granted';
}

/** Background ("all the time") permission. Must come after foreground permission. */
export async function requestBackground(): Promise<boolean> {
  if (!(await requestForeground())) return false;
  const { status } = await Location.requestBackgroundPermissionsAsync();
  return status === 'granted';
}

/** Town / area name for the header, like "Spintex, Accra". */
async function describe(coords: LatLng) {
  try {
    const [r] = await Location.reverseGeocodeAsync(coords);
    if (!r) return;
    const local = r.district || r.subregion || r.street || null;
    const city = r.city || r.region || null;
    const place = [local, city].filter((v, i, a) => v && a.indexOf(v) === i).join(', ');
    if (place) useLocation.setState({ place });
  } catch {
    // Geocoding is a nice-to-have.
  }
}

/** Live position while a screen that needs it is open. */
export function useLiveLocation(active = true) {
  useEffect(() => {
    if (!active) return;
    let sub: Location.LocationSubscription | null = null;
    let cancelled = false;
    let described = false;
    void (async () => {
      const cached = await lastKnown();
      if (cached && !useLocation.getState().coords) useLocation.setState({ coords: cached });
      if ((await checkForeground()) !== 'granted' || cancelled) return;
      const last = await Location.getLastKnownPositionAsync().catch(() => null);
      if (last && !cancelled) {
        const c = { latitude: last.coords.latitude, longitude: last.coords.longitude };
        useLocation.setState({ coords: c, speed: last.coords.speed ?? null });
      }
      sub = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.Balanced, distanceInterval: 40, timeInterval: 10_000 },
        (pos) => {
          const c = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
          useLocation.setState({ coords: c, speed: pos.coords.speed ?? null });
          void remember(c);
          if (!described) {
            described = true;
            void describe(c);
          }
        },
      );
      if (cancelled) sub.remove();
    })();
    return () => {
      cancelled = true;
      sub?.remove();
    };
  }, [active]);
}

/** Where to centre maps when we do not know where the person is yet. */
export const FALLBACK_CENTER: LatLng = { latitude: 5.6037, longitude: -0.187 }; // Accra
export { GHANA_CENTER };
