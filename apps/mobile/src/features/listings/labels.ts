import { formatGhs, moveInCost, type PropertyTypeKey } from '@rent-alert/shared';
import type { TKey, TParams } from '@/i18n';

type T = (key: TKey, params?: TParams) => string;

/** "Chamber and hall self-contained", "2-bedroom apartment", in the reader's language. */
export function typeLabel(t: T, type: PropertyTypeKey | string, bedrooms?: number | null): string {
  if (type === 'apartment' && bedrooms) return t('types.apartmentBeds', { count: bedrooms });
  if (type === 'house' && bedrooms) return t('types.houseBeds', { count: bedrooms });
  return t(`types.${type}` as TKey);
}

/** 12 → "1 year", 18 → "18 months", 24 → "2 years". */
export function periodLabel(t: T, months: number): string {
  return months % 12 === 0 ? t('common.years', { count: months / 12 }) : t('common.months', { count: months });
}

export function money(v: number | string | null | undefined, compact = false) {
  return formatGhs(Number(v ?? 0), { compact });
}

/** Everything a listing summary needs to be read aloud. */
export function spokenListing(
  t: T,
  l: { type: string; bedrooms?: number | null; town: string; rent_ghs: number; advance_months: number; deposit_ghs?: number | null },
  extra: { distance?: string; landlord?: string; verified?: boolean },
) {
  const total = moveInCost({ rentGhs: Number(l.rent_ghs), advanceMonths: l.advance_months, depositGhs: l.deposit_ghs }).total;
  const parts: { key: TKey; params?: TParams }[] = [
    {
      key: 'listing.spoken',
      params: {
        type: typeLabel(t, l.type, l.bedrooms),
        town: l.town,
        rent: money(l.rent_ghs),
        advance: periodLabel(t, l.advance_months),
        total: money(total),
        distance: extra.distance ?? '',
        landlord: extra.landlord ?? '',
      },
    },
  ];
  if (extra.verified) parts.push({ key: 'listing.spokenVerified' });
  return parts;
}
