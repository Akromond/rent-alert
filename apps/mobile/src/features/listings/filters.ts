import type { AmenityKey, PropertyTypeKey } from '@rent-alert/shared';
import { create } from 'zustand';
import type { SortKey } from './api';

export type Filters = {
  types: PropertyTypeKey[];
  minRent?: number;
  maxRent?: number;
  maxAdvance?: number;
  minBedrooms?: number;
  amenities: AmenityKey[];
  sort: SortKey;
};

const empty: Filters = { types: [], amenities: [], sort: 'relevance' };

type FilterState = Filters & {
  set: (patch: Partial<Filters>) => void;
  toggleType: (t: PropertyTypeKey) => void;
  toggleAmenity: (a: AmenityKey) => void;
  reset: () => void;
};

export const useFilters = create<FilterState>((set) => ({
  ...empty,
  set: (patch) => set(patch),
  toggleType: (t) => set((s) => ({ types: s.types.includes(t) ? s.types.filter((x) => x !== t) : [...s.types, t] })),
  toggleAmenity: (a) =>
    set((s) => ({ amenities: s.amenities.includes(a) ? s.amenities.filter((x) => x !== a) : [...s.amenities, a] })),
  reset: () => set({ ...empty }),
}));

export function activeFilterCount(f: Filters): number {
  return (
    (f.types.length ? 1 : 0) +
    (f.minRent != null || f.maxRent != null ? 1 : 0) +
    (f.maxAdvance != null ? 1 : 0) +
    (f.minBedrooms != null ? 1 : 0) +
    (f.amenities.length ? 1 : 0)
  );
}
