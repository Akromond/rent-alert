import type {
  AmenityKey,
  Database,
  LatLng,
  PropertyTypeKey,
  RegionKey,
  ReportReason,
  TablesInsert,
} from '@rent-alert/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth';
import { supabase } from '@/lib/supabase';

type Fns = Database['public']['Functions'];
export type SearchHit = Fns['search_listings']['Returns'][number];
export type ListingStatus = Database['public']['Enums']['listing_status'];
export type SortKey = 'relevance' | 'price_asc' | 'price_desc' | 'newest' | 'distance';

export type SearchParams = {
  bbox?: { minLat: number; minLng: number; maxLat: number; maxLng: number };
  center?: LatLng;
  radiusM?: number;
  region?: RegionKey;
  types?: PropertyTypeKey[];
  minRent?: number;
  maxRent?: number;
  maxAdvance?: number;
  minBedrooms?: number;
  amenities?: AmenityKey[];
  sort?: SortKey;
  limit?: number;
};

export async function searchListings(p: SearchParams): Promise<SearchHit[]> {
  const { data, error } = await supabase.rpc('search_listings', {
    p_min_lat: p.bbox?.minLat,
    p_min_lng: p.bbox?.minLng,
    p_max_lat: p.bbox?.maxLat,
    p_max_lng: p.bbox?.maxLng,
    p_lat: p.center?.latitude,
    p_lng: p.center?.longitude,
    p_radius_m: p.radiusM,
    p_region: p.region,
    p_types: p.types?.length ? p.types : undefined,
    p_min_rent: p.minRent,
    p_max_rent: p.maxRent,
    p_max_advance: p.maxAdvance,
    p_min_bedrooms: p.minBedrooms,
    p_amenities: p.amenities?.length ? p.amenities : undefined,
    p_sort: p.sort ?? 'relevance',
    p_limit: p.limit ?? 200,
  });
  if (error) throw error;
  return data ?? [];
}

export function useSearch(params: SearchParams | null) {
  return useQuery({
    queryKey: ['search', params],
    enabled: !!params,
    queryFn: () => searchListings(params!),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}

export type ListingDetail = {
  id: string;
  status: ListingStatus;
  type: PropertyTypeKey;
  bedrooms: number | null;
  bathrooms: number | null;
  rent_ghs: number;
  advance_months: number;
  deposit_ghs: number | null;
  amenities: AmenityKey[];
  description: string;
  available_from: string | null;
  town: string;
  region: RegionKey;
  latitude: number;
  longitude: number;
  is_featured: boolean;
  published_at: string | null;
  expires_at: string | null;
  is_owner: boolean;
  is_favorite: boolean;
  property: { name: string; digital_address: string | null; district: string | null; landmark: string | null };
  photos: { path: string; width: number | null; height: number | null; blurhash: string | null }[];
  landlord: {
    id: string;
    full_name: string | null;
    avatar_path: string | null;
    is_verified: boolean;
    is_caretaker: boolean;
    member_since: string;
    live_listings: number;
  };
};

export function useListing(id: string | undefined) {
  const uid = useAuth((s) => s.session?.user.id);
  return useQuery({
    queryKey: ['listing', id, uid],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('listing_detail', { p_id: id! });
      if (error) throw error;
      return (data as unknown as ListingDetail | null) ?? null;
    },
  });
}

export function recordLead(listingId: string, kind: Database['public']['Enums']['lead_kind']) {
  return supabase.rpc('record_lead', { p_listing_id: listingId, p_kind: kind }).then(() => undefined, () => undefined);
}

export async function revealContact(listingId: string): Promise<{ phone: string; whatsapp: string }> {
  const { data, error } = await supabase.rpc('reveal_contact', { p_listing_id: listingId });
  if (error) throw error;
  return data as { phone: string; whatsapp: string };
}

// ---------------------------------------------------------------------------
// Favourites
// ---------------------------------------------------------------------------
export function useFavorites() {
  const uid = useAuth((s) => s.session?.user.id);
  return useQuery({
    queryKey: ['favorites', uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('favorites')
        .select(
          'created_at, listing:listings(id, type, bedrooms, rent_ghs, advance_months, deposit_ghs, town, region, cover_photo_path, status, featured_until, owner_id)',
        )
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []).filter((f) => f.listing);
    },
  });
}

export function useToggleFavorite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ listingId, saved }: { listingId: string; saved: boolean }) => {
      const uid = useAuth.getState().session?.user.id;
      if (!uid) throw new Error('not signed in');
      const { error } = saved
        ? await supabase.from('favorites').delete().eq('user_id', uid).eq('listing_id', listingId)
        : await supabase.from('favorites').insert({ user_id: uid, listing_id: listingId });
      if (error && error.code !== '23505') throw error;
      return !saved;
    },
    onSettled: (_data, _error, variables) => {
      void qc.invalidateQueries({ queryKey: ['favorites'] });
      void qc.invalidateQueries({ queryKey: ['listing', variables.listingId] });
    },
  });
}

// ---------------------------------------------------------------------------
// Saved searches
// ---------------------------------------------------------------------------
export function useSavedSearches() {
  const uid = useAuth((s) => s.session?.user.id);
  return useQuery({
    queryKey: ['saved-searches', uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase.from('saved_searches').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export async function createSavedSearch(input: {
  name: string;
  center?: LatLng;
  radiusM?: number;
  region?: RegionKey;
  types?: PropertyTypeKey[];
  minRent?: number;
  maxRent?: number;
  maxAdvance?: number;
  amenities?: AmenityKey[];
}) {
  const uid = useAuth.getState().session?.user.id;
  if (!uid) throw new Error('not signed in');
  const { error } = await supabase.from('saved_searches').insert({
    user_id: uid,
    name: input.name.slice(0, 60),
    center: input.center ? `SRID=4326;POINT(${input.center.longitude} ${input.center.latitude})` : null,
    radius_m: input.center ? Math.round(Math.min(Math.max(input.radiusM ?? 2000, 200), 50000)) : null,
    region: input.region ?? null,
    types: input.types ?? [],
    min_rent: input.minRent ?? null,
    max_rent: input.maxRent ?? null,
    max_advance: input.maxAdvance ?? null,
    amenities: input.amenities ?? [],
  });
  if (error) throw error;
}

export type AreaInput = Parameters<typeof createSavedSearch>[0];

/** Area alerts are saved searches: an area (circle or whole region) plus what to look for. */
export async function updateSavedSearch(id: string, input: AreaInput) {
  const { error } = await supabase
    .from('saved_searches')
    .update({
      name: input.name.slice(0, 60),
      center: input.center ? `SRID=4326;POINT(${input.center.longitude} ${input.center.latitude})` : null,
      radius_m: input.center ? Math.round(Math.min(Math.max(input.radiusM ?? 2000, 200), 50000)) : null,
      region: input.region ?? null,
      types: input.types ?? [],
      min_rent: input.minRent ?? null,
      max_rent: input.maxRent ?? null,
      max_advance: input.maxAdvance ?? null,
      amenities: input.amenities ?? [],
      notify: true,
    })
    .eq('id', id);
  if (error) throw error;
}

/** The centre of a saved area, read back as coordinates. */
export function useSavedArea(id: string | undefined) {
  return useQuery({
    queryKey: ['saved-area', id],
    enabled: !!id && id !== 'new',
    queryFn: async () => {
      const { data, error } = await supabase.rpc('saved_search_detail', { p_id: id! });
      if (error) throw error;
      return (data as unknown as SavedArea | null) ?? null;
    },
  });
}

export type SavedArea = {
  id: string;
  name: string;
  latitude: number | null;
  longitude: number | null;
  radius_m: number | null;
  region: RegionKey | null;
  types: PropertyTypeKey[];
  max_rent: number | null;
  max_advance: number | null;
  notify: boolean;
};

export async function setSavedSearchNotify(id: string, notify: boolean) {
  const { error } = await supabase.from('saved_searches').update({ notify }).eq('id', id);
  if (error) throw error;
}

export async function deleteSavedSearch(id: string) {
  const { error } = await supabase.from('saved_searches').delete().eq('id', id);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Reports and viewings
// ---------------------------------------------------------------------------
export async function reportListing(listingId: string, reason: ReportReason, details?: string) {
  const uid = useAuth.getState().session?.user.id;
  if (!uid) throw new Error('not signed in');
  const { error } = await supabase
    .from('reports')
    .insert({ reporter_id: uid, listing_id: listingId, reason, details: details?.trim() || null });
  if (error) throw error;
}

export async function requestViewing(listingId: string, when: Date, note?: string) {
  const uid = useAuth.getState().session?.user.id;
  if (!uid) throw new Error('not signed in');
  // landlord_id and status are set by the viewings_guard trigger; users may not write them.
  const row = { listing_id: listingId, tenant_id: uid, proposed_for: when.toISOString(), note: note?.trim() || null };
  const { error } = await supabase.from('viewings').insert(row as TablesInsert<'viewings'>);
  if (error) throw error;
}
