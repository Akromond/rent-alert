/**
 * Web shim for expo-location, which has no native implementation in the browser.
 * metro.config.js resolves 'expo-location' here when bundling for web; native
 * builds always use the real package.
 *
 * Position reads use the browser Geolocation API (the browser prompts once).
 * Geocoding, geofencing and background updates have no browser equivalent and
 * resolve to empty/false/no-ops, which every caller already handles.
 */

const nav = (): any => (globalThis as any).navigator;

type PermissionResult = {
  status: 'granted' | 'denied' | 'undetermined';
  granted: boolean;
  canAskAgain: boolean;
  expires: string;
};

type BrowserPosition = {
  coords: {
    accuracy: number | null;
    altitude: number | null;
    altitudeAccuracy: number | null;
    heading: number | null;
    latitude: number;
    longitude: number;
    speed: number | null;
  };
  timestamp: number;
};

let lastKnownPosition: BrowserPosition | null = null;

function toPosition(p: any): BrowserPosition {
  const position: BrowserPosition = {
    coords: {
      accuracy: typeof p.coords?.accuracy === 'number' ? p.coords.accuracy : null,
      altitude: typeof p.coords?.altitude === 'number' ? p.coords.altitude : null,
      altitudeAccuracy: typeof p.coords?.altitudeAccuracy === 'number' ? p.coords.altitudeAccuracy : null,
      heading: typeof p.coords?.heading === 'number' ? p.coords.heading : null,
      latitude: p.coords.latitude,
      longitude: p.coords.longitude,
      speed: typeof p.coords?.speed === 'number' ? p.coords.speed : null,
    },
    timestamp: typeof p.timestamp === 'number' ? p.timestamp : Date.now(),
  };
  lastKnownPosition = position;
  return position;
}

function getCurrentPosition(timeoutMs: number): Promise<BrowserPosition> {
  return new Promise((resolve, reject) => {
    const geo = nav()?.geolocation;
    if (!geo) {
      reject(new Error('Geolocation is not available in this browser.'));
      return;
    }
    geo.getCurrentPosition(
      (p: any) => resolve(toPosition(p)),
      (e: any) => reject(new Error(e?.message ?? 'Geolocation failed.')),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 30_000 },
    );
  });
}

// Values mirror the real enums closely enough; only their identity matters at runtime.
export const Accuracy = { Lowest: 1, Low: 2, Balanced: 3, High: 4 } as const;
export const GeofencingEventType = { Enter: 'enter', Leave: 'leave', Stationary: 'stationary', Unknown: 'unknown' } as const;
export const ActivityType = { Other: 'other', AutomotiveNavigation: 'automotive-navigation', Fitness: 'fitness' } as const;

export async function getForegroundPermissionsAsync(): Promise<PermissionResult> {
  const permissions = nav()?.permissions;
  if (permissions && typeof permissions.query === 'function') {
    try {
      const status: any = await permissions.query({ name: 'geolocation' });
      const mapped = status?.state === 'granted' ? 'granted' : status?.state === 'denied' ? 'denied' : 'undetermined';
      return { status: mapped, granted: mapped === 'granted', canAskAgain: mapped !== 'denied', expires: 'never' };
    } catch {
      // Some browsers reject the geolocation permission name; fall through.
    }
  }
  return { status: 'undetermined', granted: false, canAskAgain: true, expires: 'never' };
}

export async function requestForegroundPermissionsAsync(): Promise<PermissionResult> {
  // Reading a position once is what makes the browser ask, same as the native prompt.
  const position = await getCurrentPosition(10_000).catch(() => null);
  return position
    ? { status: 'granted', granted: true, canAskAgain: true, expires: 'never' }
    : { status: 'denied', granted: false, canAskAgain: true, expires: 'never' };
}

export async function getBackgroundPermissionsAsync(): Promise<PermissionResult> {
  // Browsers cannot run background location; the app treats this as unavailable.
  return { status: 'denied', granted: false, canAskAgain: false, expires: 'never' };
}

export async function requestBackgroundPermissionsAsync(): Promise<PermissionResult> {
  return { status: 'denied', granted: false, canAskAgain: false, expires: 'never' };
}

export async function getCurrentPositionAsync(_options?: unknown): Promise<BrowserPosition> {
  return getCurrentPosition(15_000);
}

export async function getLastKnownPositionAsync(_options?: { maxAge?: number }): Promise<BrowserPosition | null> {
  const maxAge = _options?.maxAge ?? 10 * 60_000;
  if (lastKnownPosition && Date.now() - lastKnownPosition.timestamp <= maxAge) return lastKnownPosition;
  return null;
}

export type LocationSubscription = { remove: () => void };

export async function watchPositionAsync(
  _options: unknown,
  callback: (position: BrowserPosition) => void,
): Promise<LocationSubscription> {
  const geo = nav()?.geolocation;
  if (!geo) throw new Error('Geolocation is not available in this browser.');
  const id = geo.watchPosition(
    (p: any) => callback(toPosition(p)),
    () => {
      // Watch errors are surfaced through the permission state instead.
    },
    { enableHighAccuracy: true, timeout: 30_000, maximumAge: 10_000 },
  );
  return {
    remove: () => {
      geo.clearWatch(id);
    },
  };
}

export async function startGeofencingAsync(_taskName: string, _regions: unknown[]): Promise<void> {}

export async function stopGeofencingAsync(_taskName: string): Promise<void> {}

export async function hasStartedGeofencingAsync(_taskName: string): Promise<boolean> {
  return false;
}

export async function startLocationUpdatesAsync(_taskName: string, _options?: unknown): Promise<void> {}

export async function stopLocationUpdatesAsync(_taskName: string): Promise<void> {}

export async function hasStartedLocationUpdatesAsync(_taskName: string): Promise<boolean> {
  return false;
}

export async function geocodeAsync(_request: unknown): Promise<unknown[]> {
  // No geocoding service in the browser shim; callers already handle "no results".
  return [];
}

export async function reverseGeocodeAsync(_request: unknown): Promise<unknown[]> {
  return [];
}

export async function locationServicesEnabledAsync(): Promise<boolean> {
  return Boolean(nav()?.geolocation);
}