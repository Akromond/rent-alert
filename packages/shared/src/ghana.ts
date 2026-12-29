/**
 * Ghana-specific reference data used by the mobile app, admin console and seeds.
 * Keys are stable identifiers stored in the database; labels are display copy.
 */

export type LatLng = { latitude: number; longitude: number };

export const GHANA_BOUNDS = {
  minLat: 4.5,
  maxLat: 11.2,
  minLng: -3.3,
  maxLng: 1.3,
} as const;

/** Geographic centre used as the default map camera when location is unknown. */
export const GHANA_CENTER: LatLng = { latitude: 7.9465, longitude: -1.0232 };

export function isInGhana({ latitude, longitude }: LatLng): boolean {
  return (
    latitude >= GHANA_BOUNDS.minLat &&
    latitude <= GHANA_BOUNDS.maxLat &&
    longitude >= GHANA_BOUNDS.minLng &&
    longitude <= GHANA_BOUNDS.maxLng
  );
}

export const REGIONS = [
  { key: 'greater_accra', label: 'Greater Accra', capital: 'Accra', center: { latitude: 5.6037, longitude: -0.187 } },
  { key: 'ashanti', label: 'Ashanti', capital: 'Kumasi', center: { latitude: 6.6885, longitude: -1.6244 } },
  { key: 'western', label: 'Western', capital: 'Sekondi-Takoradi', center: { latitude: 4.8845, longitude: -1.7554 } },
  { key: 'western_north', label: 'Western North', capital: 'Sefwi Wiawso', center: { latitude: 6.2058, longitude: -2.4894 } },
  { key: 'central', label: 'Central', capital: 'Cape Coast', center: { latitude: 5.1053, longitude: -1.2466 } },
  { key: 'eastern', label: 'Eastern', capital: 'Koforidua', center: { latitude: 6.094, longitude: -0.2591 } },
  { key: 'volta', label: 'Volta', capital: 'Ho', center: { latitude: 6.6008, longitude: 0.4713 } },
  { key: 'oti', label: 'Oti', capital: 'Dambai', center: { latitude: 8.0667, longitude: 0.1833 } },
  { key: 'northern', label: 'Northern', capital: 'Tamale', center: { latitude: 9.4008, longitude: -0.8393 } },
  { key: 'savannah', label: 'Savannah', capital: 'Damongo', center: { latitude: 9.0833, longitude: -1.8167 } },
  { key: 'north_east', label: 'North East', capital: 'Nalerigu', center: { latitude: 10.5275, longitude: -0.3697 } },
  { key: 'upper_east', label: 'Upper East', capital: 'Bolgatanga', center: { latitude: 10.7856, longitude: -0.8514 } },
  { key: 'upper_west', label: 'Upper West', capital: 'Wa', center: { latitude: 10.0601, longitude: -2.5099 } },
  { key: 'bono', label: 'Bono', capital: 'Sunyani', center: { latitude: 7.3349, longitude: -2.3123 } },
  { key: 'bono_east', label: 'Bono East', capital: 'Techiman', center: { latitude: 7.5833, longitude: -1.9333 } },
  { key: 'ahafo', label: 'Ahafo', capital: 'Goaso', center: { latitude: 6.8036, longitude: -2.5172 } },
] as const satisfies readonly { key: string; label: string; capital: string; center: LatLng }[];

export type RegionKey = (typeof REGIONS)[number]['key'];
export const REGION_KEYS = REGIONS.map((r) => r.key) as [RegionKey, ...RegionKey[]];

export function regionLabel(key: RegionKey): string {
  return REGIONS.find((r) => r.key === key)?.label ?? key;
}

/** Unit types as Ghanaians actually describe them. */
export const PROPERTY_TYPES = [
  { key: 'single_room', label: 'Single room', short: 'Single room', hasBedrooms: false },
  { key: 'single_room_sc', label: 'Single room self-contained', short: 'Single S/C', hasBedrooms: false },
  { key: 'chamber_hall', label: 'Chamber & hall', short: 'Chamber & hall', hasBedrooms: false },
  { key: 'chamber_hall_sc', label: 'Chamber & hall self-contained', short: 'C&H S/C', hasBedrooms: false },
  { key: 'apartment', label: 'Apartment', short: 'Apartment', hasBedrooms: true },
  { key: 'house', label: 'Full house', short: 'House', hasBedrooms: true },
] as const;

export type PropertyTypeKey = (typeof PROPERTY_TYPES)[number]['key'];
export const PROPERTY_TYPE_KEYS = PROPERTY_TYPES.map((t) => t.key) as [PropertyTypeKey, ...PropertyTypeKey[]];

export function propertyTypeLabel(key: PropertyTypeKey, bedrooms?: number | null, short = false): string {
  const t = PROPERTY_TYPES.find((p) => p.key === key);
  if (!t) return key;
  const base = short ? t.short : t.label;
  if (t.hasBedrooms && bedrooms) return `${bedrooms}-bed ${base.toLowerCase()}`;
  return base;
}

export const AMENITY_GROUPS = ['water', 'power', 'facilities', 'security', 'comfort'] as const;
export type AmenityGroup = (typeof AMENITY_GROUPS)[number];

/** `icon` names map to the custom local icon set in the mobile design system. */
export const AMENITIES = [
  { key: 'water_pipe', label: 'Pipe-borne water', group: 'water', icon: 'tap' },
  { key: 'water_polytank', label: 'Polytank', group: 'water', icon: 'polytank' },
  { key: 'water_borehole', label: 'Borehole', group: 'water', icon: 'borehole' },
  { key: 'meter_prepaid_own', label: 'Own prepaid meter', group: 'power', icon: 'prepaid-meter' },
  { key: 'meter_shared', label: 'Shared meter', group: 'power', icon: 'shared-meter' },
  { key: 'backup_power', label: 'Backup power', group: 'power', icon: 'generator' },
  { key: 'private_bath', label: 'Private bathroom', group: 'facilities', icon: 'bath' },
  { key: 'private_toilet', label: 'Private toilet', group: 'facilities', icon: 'toilet' },
  { key: 'private_kitchen', label: 'Private kitchen', group: 'facilities', icon: 'kitchen' },
  { key: 'porch', label: 'Porch', group: 'facilities', icon: 'porch' },
  { key: 'parking', label: 'Parking', group: 'facilities', icon: 'car' },
  { key: 'walled_gated', label: 'Walled & gated', group: 'security', icon: 'gate' },
  { key: 'security', label: 'Watchman / security', group: 'security', icon: 'shield' },
  { key: 'tarred_road', label: 'Tarred road access', group: 'security', icon: 'road' },
  { key: 'tiled', label: 'Tiled floors', group: 'comfort', icon: 'tiles' },
  { key: 'pop_ceiling', label: 'POP ceiling', group: 'comfort', icon: 'ceiling' },
  { key: 'wardrobe', label: 'Wardrobe', group: 'comfort', icon: 'wardrobe' },
  { key: 'ceiling_fan', label: 'Ceiling fan', group: 'comfort', icon: 'fan' },
  { key: 'air_conditioning', label: 'Air conditioning', group: 'comfort', icon: 'snowflake' },
  { key: 'furnished', label: 'Furnished', group: 'comfort', icon: 'sofa' },
] as const satisfies readonly { key: string; label: string; group: AmenityGroup; icon: string }[];

export type AmenityKey = (typeof AMENITIES)[number]['key'];
export const AMENITY_KEYS = AMENITIES.map((a) => a.key) as [AmenityKey, ...AmenityKey[]];

/** Advance periods landlords commonly ask for, in months. */
export const ADVANCE_OPTIONS = [1, 3, 6, 12, 18, 24] as const;
export type AdvanceMonths = (typeof ADVANCE_OPTIONS)[number];

export function advanceLabel(months: number): string {
  if (months % 12 === 0) {
    const years = months / 12;
    return `${years} yr${years > 1 ? 's' : ''} advance`;
  }
  return `${months} mo${months > 1 ? 's' : ''} advance`;
}
