import { z } from 'zod';
import { ADVANCE_OPTIONS, AMENITY_KEYS, isInGhana, PROPERTY_TYPE_KEYS, REGION_KEYS } from './ghana';

/** Mobile network prefixes (after the leading 0 / +233): MTN, Telecel, AT. */
const GH_MOBILE_PREFIXES = new Set(['20', '23', '24', '25', '26', '27', '28', '50', '53', '54', '55', '56', '57', '59']);

/**
 * Normalise a Ghana mobile number to E.164 (+233XXXXXXXXX).
 * Accepts "024 123 4567", "0241234567", "233241234567", "+233 24 123 4567".
 * Returns null when it is not a valid Ghana mobile number.
 */
export function normalizeGhanaPhone(input: string): string | null {
  let digits = input.replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) digits = digits.slice(1);
  if (digits.startsWith('00233')) digits = digits.slice(5);
  else if (digits.startsWith('233')) digits = digits.slice(3);
  else if (digits.startsWith('0')) digits = digits.slice(1);
  if (!/^\d{9}$/.test(digits)) return null;
  if (!GH_MOBILE_PREFIXES.has(digits.slice(0, 2))) return null;
  return `+233${digits}`;
}

/** "+233241234567" → "024 123 4567" */
export function formatGhanaPhone(e164: string): string {
  const local = e164.replace(/^\+233/, '0');
  return local.length === 10 ? `${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}` : e164;
}

export const ghanaPhoneSchema = z
  .string()
  .transform((v, ctx) => {
    const n = normalizeGhanaPhone(v);
    if (!n) {
      ctx.addIssue({ code: 'custom', message: 'Enter a valid Ghana mobile number' });
      return z.NEVER;
    }
    return n;
  });

/** Ghana Card PIN, e.g. GHA-123456789-0 */
export const GHANA_CARD_RE = /^GHA-\d{9}-\d$/;
export function normalizeGhanaCard(input: string): string {
  const raw = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (/^GHA\d{10}$/.test(raw)) return `GHA-${raw.slice(3, 12)}-${raw.slice(12)}`;
  return input.toUpperCase().trim();
}
export const ghanaCardSchema = z
  .string()
  .transform(normalizeGhanaCard)
  .refine((v) => GHANA_CARD_RE.test(v), 'Ghana Card number looks like GHA-123456789-0');

/** GhanaPostGPS digital address, e.g. GA-183-8164 or AK-0485-9323. */
export const DIGITAL_ADDRESS_RE = /^[A-Z]{2}-\d{3,4}-\d{3,4}$/;
export function normalizeDigitalAddress(input: string): string {
  const raw = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const m = /^([A-Z]{2})(\d{3,4})(\d{4})$/.exec(raw);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : input.toUpperCase().trim();
}
export const digitalAddressSchema = z
  .string()
  .transform(normalizeDigitalAddress)
  .refine((v) => DIGITAL_ADDRESS_RE.test(v), 'Digital address looks like GA-183-8164');

export const propertyInputSchema = z
  .object({
    name: z.string().trim().min(2, 'Give the property a name').max(80),
    latitude: z.number(),
    longitude: z.number(),
    digitalAddress: digitalAddressSchema.optional(),
    region: z.enum(REGION_KEYS),
    district: z.string().trim().max(80).optional(),
    town: z.string().trim().min(2, 'Which town or area?').max(80),
    landmark: z.string().trim().max(120).optional(),
  })
  .refine((p) => isInGhana(p), { message: 'Pin must be inside Ghana', path: ['latitude'] });
export type PropertyInput = z.infer<typeof propertyInputSchema>;

export const listingInputSchema = z
  .object({
    type: z.enum(PROPERTY_TYPE_KEYS),
    bedrooms: z.number().int().min(1).max(10).nullable(),
    bathrooms: z.number().int().min(0).max(10).nullable(),
    rentGhs: z.number().positive('Enter the monthly rent').max(1_000_000),
    advanceMonths: z
      .number()
      .int()
      .refine((m) => (ADVANCE_OPTIONS as readonly number[]).includes(m), 'Choose an advance period'),
    depositGhs: z.number().min(0).max(1_000_000).nullable(),
    amenities: z.array(z.enum(AMENITY_KEYS)).max(AMENITY_KEYS.length),
    description: z.string().trim().min(30, 'Describe the place in at least 30 characters').max(2000),
    availableFrom: z.string().date().nullable(),
  })
  .refine((l) => !['apartment', 'house'].includes(l.type) || l.bedrooms != null, {
    message: 'How many bedrooms?',
    path: ['bedrooms'],
  });
export type ListingInput = z.infer<typeof listingInputSchema>;

export const MIN_LISTING_PHOTOS = 4;
export const MAX_LISTING_PHOTOS = 15;

export const REPORT_REASONS = [
  { key: 'agent', label: 'This is an agent, not the landlord' },
  { key: 'commission', label: 'Asked me for commission or viewing fee' },
  { key: 'scam', label: 'Scam or asked for money before viewing' },
  { key: 'already_rented', label: 'Already rented' },
  { key: 'wrong_info', label: 'Wrong price, photos or location' },
  { key: 'inappropriate', label: 'Offensive or inappropriate' },
  { key: 'other', label: 'Something else' },
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number]['key'];
