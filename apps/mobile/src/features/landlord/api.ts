import type { AmenityKey, LatLng, PropertyTypeKey, RegionKey, Tables } from '@rent-alert/shared';
import { useQuery } from '@tanstack/react-query';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useAuth } from '@/features/auth';
import { queryClient } from '@/lib/query';
import { supabase } from '@/lib/supabase';

export type Property = Tables<'properties'>;
export type MyListing = Tables<'listings'> & { leads7d: number };
export type Verification = Pick<
  Tables<'landlord_verifications'>,
  'id' | 'kind' | 'legal_name' | 'ghana_card_last4' | 'status' | 'review_notes' | 'submitted_at' | 'reviewed_at'
>;

const uid = () => {
  const id = useAuth.getState().session?.user.id;
  if (!id) throw new Error('not signed in');
  return id;
};
const randomId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

/**
 * Resize to at most 1600 px wide and compress before upload: listing photos stay sharp
 * on a phone screen while costing tenants and landlords far less mobile data.
 */
export async function uploadImage(
  bucket: 'listing-photos' | 'verification-docs' | 'property-docs' | 'avatars',
  localUri: string,
  folder: string,
  maxWidth = 1600,
): Promise<{ path: string; width: number; height: number }> {
  const ctx = ImageManipulator.manipulate(localUri);
  ctx.resize({ width: maxWidth });
  const ref = await ctx.renderAsync();
  const out = await ref.saveAsync({ compress: 0.78, format: SaveFormat.JPEG });
  const body = await (await fetch(out.uri)).arrayBuffer();
  const path = `${uid()}/${folder}/${randomId()}.jpg`;
  const { error } = await supabase.storage.from(bucket).upload(path, body, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
  return { path, width: out.width, height: out.height };
}

// ---------------------------------------------------------------------------
// Verification
// ---------------------------------------------------------------------------
export function useMyVerification() {
  const id = useAuth((s) => s.session?.user.id);
  return useQuery({
    queryKey: ['verification', id],
    enabled: !!id,
    queryFn: async (): Promise<Verification | null> => {
      const { data, error } = await supabase
        .from('landlord_verifications')
        .select('id, kind, legal_name, ghana_card_last4, status, review_notes, submitted_at, reviewed_at')
        .order('submitted_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

/**
 * Biometric Ghana Card check (L.I. 2523): card number + live selfie, matched by the server
 * against the National Identity Register through a certified provider. No card images.
 */
export async function submitVerification(input: {
  kind: 'landlord' | 'caretaker';
  legalName: string;
  ghanaCard: string;
  selfiePath: string;
  consent: true;
}): Promise<{ status: 'approved' | 'pending' | 'rejected'; result: string }> {
  const { data, error } = await supabase.functions.invoke('submit-verification', {
    body: {
      kind: input.kind,
      legal_name: input.legalName,
      ghana_card: input.ghanaCard,
      selfie_path: input.selfiePath,
      consent: input.consent,
    },
  });
  if (error) {
    // Edge Function errors carry our plain-language message in the JSON body.
    const ctx = (error as { context?: Response }).context;
    const body = ctx ? await ctx.json().catch(() => null) : null;
    throw new Error(body?.error?.message ?? error.message);
  }
  await queryClient.invalidateQueries({ queryKey: ['verification'] });
  return data;
}

// ---------------------------------------------------------------------------
// Properties
// ---------------------------------------------------------------------------
export function useMyProperties() {
  const id = useAuth((s) => s.session?.user.id);
  return useQuery({
    queryKey: ['my-properties', id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase.from('properties').select('*').eq('owner_id', id!).order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export async function createProperty(input: {
  name: string;
  location: LatLng;
  digitalAddress?: string;
  region: RegionKey;
  town: string;
  landmark?: string;
  docs: { kind: 'ownership' | 'caretaker_authorization'; path: string }[];
}) {
  const owner = uid();
  const { data, error } = await supabase
    .from('properties')
    .insert({
      owner_id: owner,
      name: input.name.trim(),
      location: `SRID=4326;POINT(${input.location.longitude} ${input.location.latitude})`,
      digital_address: input.digitalAddress || null,
      region: input.region,
      town: input.town.trim(),
      landmark: input.landmark?.trim() || null,
    })
    .select('id')
    .single();
  if (error) throw error;
  if (input.docs.length) {
    const { error: docError } = await supabase
      .from('property_documents')
      .insert(input.docs.map((d) => ({ property_id: data.id, kind: d.kind, path: d.path })));
    if (docError) throw docError;
  }
  await queryClient.invalidateQueries({ queryKey: ['my-properties'] });
  return data.id;
}

// ---------------------------------------------------------------------------
// Listings
// ---------------------------------------------------------------------------
export function useMyListings() {
  const id = useAuth((s) => s.session?.user.id);
  return useQuery({
    queryKey: ['my-listings', id],
    enabled: !!id,
    queryFn: async (): Promise<MyListing[]> => {
      const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
      const [{ data: listings, error }, { data: leads }] = await Promise.all([
        supabase.from('listings').select('*').eq('owner_id', id!).order('created_at', { ascending: false }),
        supabase.from('listing_leads').select('listing_id, kind').gte('created_at', since),
      ]);
      if (error) throw error;
      const counts = new Map<string, number>();
      for (const l of leads ?? []) if (l.kind !== 'view') counts.set(l.listing_id, (counts.get(l.listing_id) ?? 0) + 1);
      return (listings ?? []).map((l) => ({ ...l, leads7d: counts.get(l.id) ?? 0 }));
    },
  });
}

export function useDashboardStats() {
  const id = useAuth((s) => s.session?.user.id);
  return useQuery({
    queryKey: ['landlord-stats', id],
    enabled: !!id,
    queryFn: async () => {
      const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
      const [{ data: leads }, { count: viewings }] = await Promise.all([
        supabase.from('listing_leads').select('kind').gte('created_at', since),
        supabase
          .from('viewings')
          .select('id', { count: 'exact', head: true })
          .eq('landlord_id', id!)
          .in('status', ['requested', 'confirmed'])
          .gte('proposed_for', new Date().toISOString()),
      ]);
      const views = (leads ?? []).filter((l) => l.kind === 'view').length;
      const contacts = (leads ?? []).filter((l) => l.kind !== 'view' && l.kind !== 'alert_open').length;
      return { views, contacts, viewings: viewings ?? 0 };
    },
  });
}

export type ListingDraft = {
  propertyId: string;
  type: PropertyTypeKey;
  bedrooms: number | null;
  bathrooms: number | null;
  rentGhs: number;
  advanceMonths: number;
  depositGhs: number | null;
  amenities: AmenityKey[];
  description: string;
  availableFrom: string | null;
};

export async function createListing(d: ListingDraft): Promise<string> {
  // location/region/town are copied from the property by a trigger.
  const row = {
    property_id: d.propertyId,
    owner_id: uid(),
    type: d.type,
    bedrooms: d.bedrooms,
    bathrooms: d.bathrooms,
    rent_ghs: d.rentGhs,
    advance_months: d.advanceMonths,
    deposit_ghs: d.depositGhs,
    amenities: d.amenities,
    description: d.description.trim(),
    available_from: d.availableFrom,
  };
  const { data, error } = await supabase
    .from('listings')
    .insert(row as Tables<'listings'>)
    .select('id')
    .single();
  if (error) throw error;
  return data.id;
}

export async function addListingPhotos(listingId: string, photos: { path: string; width: number; height: number }[], start = 0) {
  if (!photos.length) return;
  const { error } = await supabase
    .from('listing_photos')
    .insert(photos.map((p, i) => ({ listing_id: listingId, path: p.path, width: p.width, height: p.height, position: start + i })));
  if (error) throw error;
}

export async function publishListing(id: string): Promise<'active' | 'pending' | string> {
  const { data, error } = await supabase.rpc('publish_listing', { p_listing_id: id });
  if (error) throw error;
  await invalidateLandlord();
  return data;
}

export async function setListingStatus(id: string, status: 'rented' | 'draft' | 'removed') {
  const { error } = await supabase.from('listings').update({ status }).eq('id', id);
  if (error) throw error;
  await invalidateLandlord();
}

export async function updateRent(id: string, rentGhs: number) {
  const { error } = await supabase.from('listings').update({ rent_ghs: rentGhs }).eq('id', id);
  if (error) throw error;
  await invalidateLandlord();
}

export async function deleteDraft(id: string) {
  const { error } = await supabase.from('listings').delete().eq('id', id);
  if (error) throw error;
  await invalidateLandlord();
}

export async function invalidateLandlord() {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['my-listings'] }),
    queryClient.invalidateQueries({ queryKey: ['landlord-stats'] }),
    queryClient.invalidateQueries({ queryKey: ['listing'] }),
  ]);
}
