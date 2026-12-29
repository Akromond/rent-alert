-- Rent Alert: row level security, column grants, storage, realtime, cron.
--
-- Supabase grants every privilege on public tables to anon/authenticated by default.
-- We revoke that and grant back only what each table needs, column by column where
-- users must not touch server-managed fields (verification flags, counters, featured_until…).

-- ---------------------------------------------------------------------------
-- Reset table privileges
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'landlord_verifications', 'properties', 'property_documents', 'listings', 'listing_photos',
    'favorites', 'saved_searches', 'alert_prefs', 'alert_events', 'conversations', 'messages', 'viewings',
    'listing_leads', 'reports', 'push_tokens', 'payments', 'app_config'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
grant select on public.profiles to authenticated;
grant update (full_name, avatar_path, active_mode) on public.profiles to authenticated;

create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

grant select on public.public_profiles to anon, authenticated;

-- ---------------------------------------------------------------------------
-- landlord_verifications: written only by the submit-verification Edge Function (service role).
-- Users can see the status of their own submissions, never the document paths or card hash.
-- ---------------------------------------------------------------------------
grant select (id, user_id, kind, legal_name, ghana_card_last4, status, review_notes, submitted_at, reviewed_at)
  on public.landlord_verifications to authenticated;

create policy verifications_select on public.landlord_verifications for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------------------
-- properties & proof documents
-- ---------------------------------------------------------------------------
grant select, delete on public.properties to authenticated;
grant insert (owner_id, name, location, digital_address, region, district, town, landmark)
  on public.properties to authenticated;
grant update (name, location, digital_address, region, district, town, landmark)
  on public.properties to authenticated;

create policy properties_select on public.properties for select to authenticated
  using (owner_id = auth.uid() or public.is_admin());
create policy properties_insert on public.properties for insert to authenticated
  with check (owner_id = auth.uid() and public.is_full_user());
create policy properties_update on public.properties for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy properties_delete on public.properties for delete to authenticated
  using (
    owner_id = auth.uid()
    and not exists (
      select 1 from public.listings l where l.property_id = properties.id and l.status in ('active', 'pending')
    )
  );

grant select, delete on public.property_documents to authenticated;
grant insert (property_id, kind, path) on public.property_documents to authenticated;

create policy property_documents_select on public.property_documents for select to authenticated
  using (
    public.is_admin()
    or exists (select 1 from public.properties p where p.id = property_id and p.owner_id = auth.uid())
  );
create policy property_documents_insert on public.property_documents for insert to authenticated
  with check (
    split_part(path, '/', 1) = auth.uid()::text
    and exists (select 1 from public.properties p where p.id = property_id and p.owner_id = auth.uid())
  );
create policy property_documents_delete on public.property_documents for delete to authenticated
  using (exists (select 1 from public.properties p where p.id = property_id and p.owner_id = auth.uid()));

-- ---------------------------------------------------------------------------
-- listings & photos
-- ---------------------------------------------------------------------------
grant select on public.listings to anon, authenticated;
grant insert (property_id, owner_id, type, bedrooms, bathrooms, rent_ghs, advance_months, deposit_ghs,
              amenities, description, available_from)
  on public.listings to authenticated;
grant update (property_id, type, bedrooms, bathrooms, rent_ghs, advance_months, deposit_ghs,
              amenities, description, available_from, status)
  on public.listings to authenticated;
grant delete on public.listings to authenticated;

create policy listings_select_public on public.listings for select to anon, authenticated
  using (status = 'active');
create policy listings_select_own on public.listings for select to authenticated
  using (owner_id = auth.uid() or public.is_admin());
create policy listings_insert on public.listings for insert to authenticated
  with check (owner_id = auth.uid() and public.is_full_user());
create policy listings_update on public.listings for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy listings_delete on public.listings for delete to authenticated
  using (owner_id = auth.uid() and status = 'draft');

grant select on public.listing_photos to anon, authenticated;
grant insert (listing_id, path, width, height, blurhash, position) on public.listing_photos to authenticated;
grant update (position) on public.listing_photos to authenticated;
grant delete on public.listing_photos to authenticated;

-- Photos are visible whenever their listing is (the subquery runs under listings RLS).
create policy listing_photos_select on public.listing_photos for select to anon, authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id));
create policy listing_photos_insert on public.listing_photos for insert to authenticated
  with check (
    split_part(path, '/', 1) = auth.uid()::text
    and exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid())
  );
create policy listing_photos_update on public.listing_photos for update to authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()));
create policy listing_photos_delete on public.listing_photos for delete to authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()));

-- ---------------------------------------------------------------------------
-- Tenant-owned rows
-- ---------------------------------------------------------------------------
grant select, insert, delete on public.favorites to authenticated;
create policy favorites_own on public.favorites for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update, delete on public.saved_searches to authenticated;
create policy saved_searches_own on public.saved_searches for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update on public.alert_prefs to authenticated;
create policy alert_prefs_own on public.alert_prefs for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert on public.alert_events to authenticated;
grant update (opened_at) on public.alert_events to authenticated;
create policy alert_events_own on public.alert_events for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update, delete on public.push_tokens to authenticated;
create policy push_tokens_own on public.push_tokens for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Conversations & messages (conversations are created by start_conversation())
-- ---------------------------------------------------------------------------
grant select on public.conversations to authenticated;
create policy conversations_participant on public.conversations for select to authenticated
  using (auth.uid() in (tenant_id, landlord_id));

grant select on public.messages to authenticated;
grant insert (conversation_id, sender_id, body) on public.messages to authenticated;
create policy messages_select on public.messages for select to authenticated
  using (exists (
    select 1 from public.conversations c
     where c.id = conversation_id and auth.uid() in (c.tenant_id, c.landlord_id)
  ));
create policy messages_insert on public.messages for insert to authenticated
  with check (
    sender_id = auth.uid()
    and public.is_full_user()
    and exists (
      select 1 from public.conversations c
       where c.id = conversation_id and auth.uid() in (c.tenant_id, c.landlord_id)
    )
  );

-- ---------------------------------------------------------------------------
-- Viewings
-- ---------------------------------------------------------------------------
grant select on public.viewings to authenticated;
grant insert (listing_id, tenant_id, proposed_for, note) on public.viewings to authenticated;
grant update (status, proposed_for, note) on public.viewings to authenticated;
create policy viewings_select on public.viewings for select to authenticated
  using (auth.uid() in (tenant_id, landlord_id));
create policy viewings_insert on public.viewings for insert to authenticated
  with check (tenant_id = auth.uid() and public.is_full_user());
create policy viewings_update on public.viewings for update to authenticated
  using (auth.uid() in (tenant_id, landlord_id)) with check (auth.uid() in (tenant_id, landlord_id));

-- ---------------------------------------------------------------------------
-- Leads (written by record_lead / reveal_contact), reports, payments, config
-- ---------------------------------------------------------------------------
grant select on public.listing_leads to authenticated;
create policy listing_leads_owner on public.listing_leads for select to authenticated
  using (
    public.is_admin()
    or exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid())
  );

grant select on public.reports to authenticated;
grant insert (reporter_id, listing_id, reported_user_id, reason, details) on public.reports to authenticated;
create policy reports_select on public.reports for select to authenticated
  using (reporter_id = auth.uid() or public.is_admin());
create policy reports_insert on public.reports for insert to authenticated
  with check (reporter_id = auth.uid() and public.is_full_user());

grant select on public.payments to authenticated;
create policy payments_select on public.payments for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

grant select on public.app_config to anon, authenticated;
grant update (value) on public.app_config to authenticated;
create policy app_config_read on public.app_config for select to anon, authenticated using (true);
create policy app_config_admin on public.app_config for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Function privileges: internal helpers are not part of the public API.
-- ---------------------------------------------------------------------------
revoke execute on function public.expire_listings() from public, anon, authenticated;
revoke execute on function public.saved_search_matches(uuid) from public, anon, authenticated;
revoke execute on function public.fence_candidates(double precision, double precision, integer, integer) from public, anon;
grant execute on function public.fence_candidates(double precision, double precision, integer, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- Storage
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('listing-photos', 'listing-photos', true, 8388608, array['image/jpeg', 'image/png', 'image/webp']),
  ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('verification-docs', 'verification-docs', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('property-docs', 'property-docs', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

-- Every upload lives under "<user id>/…" in its bucket.
create policy storage_public_write on storage.objects for insert to authenticated
  with check (
    bucket_id in ('listing-photos', 'avatars', 'property-docs', 'verification-docs')
    and (storage.foldername(name))[1] = auth.uid()::text
  );
create policy storage_public_delete on storage.objects for delete to authenticated
  using (
    bucket_id in ('listing-photos', 'avatars', 'property-docs')
    and (storage.foldername(name))[1] = auth.uid()::text
  );
-- Owners may read back their own property proof; identity documents are admin-only (service role).
create policy storage_property_docs_read on storage.objects for select to authenticated
  using (bucket_id = 'property-docs' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------------------
-- Realtime chat
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table public.messages, public.conversations;

-- ---------------------------------------------------------------------------
-- Scheduled jobs
-- ---------------------------------------------------------------------------
create extension if not exists pg_cron;
select cron.schedule('expire-listings', '7 * * * *', $$select public.expire_listings()$$);
