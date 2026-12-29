import type { LatLng } from './ghana';

const EARTH_RADIUS_M = 6_371_008.8;
const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance in metres. */
export function distanceMeters(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** "80 m", "250 m", "1.2 km", "14 km". */
export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.max(10, Math.round(meters / 10) * 10)} m`;
  const km = meters / 1000;
  return km < 10 ? `${km.toFixed(1).replace(/\.0$/, '')} km` : `${Math.round(km)} km`;
}

export type BBox = { minLat: number; minLng: number; maxLat: number; maxLng: number };

/** Bounding box that fully contains a circle of `radiusM` around `center`. */
export function bboxAround(center: LatLng, radiusM: number): BBox {
  const dLat = (radiusM / EARTH_RADIUS_M) * (180 / Math.PI);
  const dLng = dLat / Math.max(0.01, Math.cos(toRad(center.latitude)));
  return {
    minLat: center.latitude - dLat,
    maxLat: center.latitude + dLat,
    minLng: center.longitude - dLng,
    maxLng: center.longitude + dLng,
  };
}

/** Universal Google Maps directions link; opens the Google Maps app when installed. */
export function googleDirectionsUrl(dest: LatLng, mode: 'driving' | 'walking' = 'driving'): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${dest.latitude},${dest.longitude}&travelmode=${mode}`;
}

export function appleDirectionsUrl(dest: LatLng, mode: 'driving' | 'walking' = 'driving'): string {
  return `https://maps.apple.com/?daddr=${dest.latitude},${dest.longitude}&dirflg=${mode === 'walking' ? 'w' : 'd'}`;
}
