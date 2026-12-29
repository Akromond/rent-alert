-- Rent Alert: business rules, triggers and RPCs.
--
-- Pattern: rows that need protected state changes (publishing, approvals, counters) are only
-- changed by SECURITY DEFINER functions. Triggers enforce the rules whenever a statement is
-- issued directly by an end user (current_user = authenticated/anon).

-- ---------------------------------------------------------------------------
-- Context helpers
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and 'admin' = any (p.roles) and p.banned_at is null
  );
$$;

-- True for our own SECURITY DEFINER functions, migrations, cron and the service role.
-- Must stay SECURITY INVOKER so current_user reflects the caller.
create or replace function public.is_trusted_context()
returns boolean language sql stable set search_path = '' as $$
  select current_user not in ('authenticated', 'anon') or public.is_admin();
$$;

-- A signed-in user who has verified a phone number (not an anonymous browsing session).
create or replace function public.is_full_user()
returns boolean language sql stable set search_path = '' as $$
  select auth.uid() is not null
     and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false;
$$;

create or replace function public.config_value(p_key text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select value from public.app_config where key = p_key;
$$;

create or replace function public.is_premium(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((public.config_value('premium_enabled'))::boolean, false)
     and exists (select 1 from public.profiles where id = p_user and premium_until > now());
$$;

-- ---------------------------------------------------------------------------
-- New users → profile + default alert preferences
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, phone, full_name)
  values (
    new.id,
    case when coalesce(new.phone, '') = '' then null else '+' || ltrim(new.phone, '+') end,
    nullif(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do nothing;
  insert into public.alert_prefs (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.handle_user_phone_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles
     set phone = case when coalesce(new.phone, '') = '' then null else '+' || ltrim(new.phone, '+') end
   where id = new.id;
  return new;
end $$;

create trigger on_auth_user_phone_changed
  after update of phone on auth.users for each row
  when (old.phone is distinct from new.phone)
  execute function public.handle_user_phone_change();

-- ---------------------------------------------------------------------------
-- Properties: moving an approved pin far away sends it back for review
-- ---------------------------------------------------------------------------
create or replace function public.properties_guard()
returns trigger language plpgsql set search_path = public, extensions, pg_temp as $$
begin
  if public.is_trusted_context() then return new; end if;
  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.review_notes := null;
  elsif new.status = 'approved' and st_distance(old.location, new.location) > 150 then
    new.status := 'pending';
  end if;
  return new;
end $$;

create trigger properties_guard before insert or update on public.properties
  for each row execute function public.properties_guard();

-- Keep the denormalised copy on listings in sync.
create or replace function public.properties_propagate()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.listings
     set location = new.location, region = new.region, town = new.town
   where property_id = new.id;
  return new;
end $$;

create trigger properties_propagate after update of location, region, town on public.properties
  for each row execute function public.properties_propagate();

-- ---------------------------------------------------------------------------
-- Listings
-- ---------------------------------------------------------------------------
create or replace function public.listings_sync_property()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  p record;
begin
  select location, region, town, owner_id into p from public.properties where id = new.property_id;
  if not found then
    raise exception 'Property not found' using errcode = 'P0002';
  end if;
  if p.owner_id <> new.owner_id then
    raise exception 'A listing must belong to the owner of its property' using errcode = '42501';
  end if;
  new.location := p.location;
  new.region := p.region;
  new.town := p.town;
  return new;
end $$;

create trigger listings_sync_property before insert or update of property_id, owner_id on public.listings
  for each row execute function public.listings_sync_property();

create or replace function public.listings_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if public.is_trusted_context() then return new; end if;

  if tg_op = 'INSERT' then
    new.status := 'draft';
    return new;
  end if;

  if new.status is distinct from old.status then
    if old.status = 'removed' then
      raise exception 'This listing was removed and cannot be changed' using errcode = '42501';
    end if;
    -- Going live always goes through publish_listing() so verification, photo and cap rules apply.
    if new.status not in ('draft', 'rented', 'removed') then
      raise exception 'Use publish_listing() to publish or renew a listing' using errcode = '42501';
    end if;
    if new.status = 'rented' then new.rented_at := now(); end if;
    if new.status in ('draft', 'removed') then new.expires_at := null; end if;
  end if;
  return new;
end $$;

create trigger listings_guard before insert or update on public.listings
  for each row execute function public.listings_guard();

-- Photo count + cover photo are derived from listing_photos.
create or replace function public.listing_photos_sync()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  lid uuid := coalesce(new.listing_id, old.listing_id);
begin
  update public.listings l
     set photo_count = (select count(*) from public.listing_photos where listing_id = lid),
         cover_photo_path = (
           select path from public.listing_photos where listing_id = lid
           order by position, created_at limit 1
         )
   where l.id = lid;
  return null;
end $$;

create trigger listing_photos_sync after insert or update or delete on public.listing_photos
  for each row execute function public.listing_photos_sync();

-- Publish a draft, or renew an active/expired/rented listing for another TTL period.
-- A landlord's first listing, or any listing on a property whose proof is still pending,
-- goes to the moderation queue ('pending') instead of going live.
create or replace function public.publish_listing(p_listing_id uuid)
returns public.listing_status language plpgsql security definer set search_path = '' as $$
declare
  l public.listings;
  prof public.profiles;
  prop public.properties;
  live_count integer;
  has_history boolean;
  ttl integer := coalesce((public.config_value('listing_ttl_days'))::text::integer, 30);
  next_status public.listing_status;
begin
  select * into l from public.listings where id = p_listing_id for update;
  if not found or l.owner_id is distinct from auth.uid() then
    raise exception 'Listing not found' using errcode = 'P0002';
  end if;

  select * into prof from public.profiles where id = l.owner_id;
  if prof.banned_at is not null then
    raise exception 'Your account is suspended' using errcode = '42501';
  end if;
  if not prof.is_verified_landlord then
    raise exception 'Verify your identity with your Ghana Card before publishing' using errcode = '42501';
  end if;

  if l.status = 'removed' then
    raise exception 'This listing was removed and cannot be published' using errcode = '42501';
  end if;
  if l.status = 'pending' then
    return 'pending';
  end if;
  if l.status = 'active' then
    update public.listings set expires_at = now() + make_interval(days => ttl) where id = l.id;
    return 'active';
  end if;

  if l.photo_count < 4 then
    raise exception 'Add at least 4 photos before publishing' using errcode = '23514';
  end if;

  select * into prop from public.properties where id = l.property_id;
  if prop.status = 'rejected' then
    raise exception 'The proof for this property was rejected. Upload new proof first.' using errcode = '42501';
  end if;

  select count(*) into live_count from public.listings
   where owner_id = l.owner_id and status in ('active', 'pending') and id <> l.id;
  if live_count >= prof.listing_cap then
    raise exception 'You can have at most % live listings. Mark rented ones as rented first.', prof.listing_cap
      using errcode = '23514';
  end if;

  select exists (
    select 1 from public.listings where owner_id = l.owner_id and published_at is not null and id <> l.id
  ) into has_history;

  next_status := case when has_history and prop.status = 'approved'
                      then 'active'::public.listing_status
                      else 'pending'::public.listing_status end;

  update public.listings
     set status = next_status,
         published_at = case when next_status = 'active' then coalesce(published_at, now()) else published_at end,
         expires_at = case when next_status = 'active' then now() + make_interval(days => ttl) end,
         rented_at = null,
         review_notes = null
   where id = l.id;
  return next_status;
end $$;

-- ---------------------------------------------------------------------------
-- Admin review & moderation
-- ---------------------------------------------------------------------------
create or replace function public.assert_admin()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;
end $$;

create or replace function public.review_verification(p_id uuid, p_approve boolean, p_notes text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v public.landlord_verifications;
  granted public.user_role;
begin
  perform public.assert_admin();
  select * into v from public.landlord_verifications where id = p_id for update;
  if not found then raise exception 'Verification not found' using errcode = 'P0002'; end if;

  update public.landlord_verifications
     set status = case when p_approve then 'approved'::public.review_status else 'rejected' end,
         reviewer_id = auth.uid(), review_notes = p_notes, reviewed_at = now()
   where id = p_id;

  if p_approve then
    granted := case when v.kind = 'caretaker' then 'caretaker'::public.user_role else 'landlord' end;
    update public.profiles
       set is_verified_landlord = true,
           full_name = coalesce(full_name, v.legal_name),
           roles = case when granted = any (roles) then roles else array_append(roles, granted) end
     where id = v.user_id;
  end if;
end $$;

create or replace function public.review_property(p_id uuid, p_approve boolean, p_notes text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_admin();
  update public.properties
     set status = case when p_approve then 'approved'::public.review_status else 'rejected' end,
         review_notes = p_notes
   where id = p_id;
  if not found then raise exception 'Property not found' using errcode = 'P0002'; end if;
end $$;

create or replace function public.review_listing(p_id uuid, p_approve boolean, p_notes text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  l public.listings;
  ttl integer := coalesce((public.config_value('listing_ttl_days'))::text::integer, 30);
begin
  perform public.assert_admin();
  select * into l from public.listings where id = p_id for update;
  if not found then raise exception 'Listing not found' using errcode = 'P0002'; end if;
  if p_approve then
    if (select status from public.properties where id = l.property_id) <> 'approved' then
      raise exception 'Approve the property proof first' using errcode = '23514';
    end if;
    update public.listings
       set status = 'active', published_at = coalesce(published_at, now()),
           expires_at = now() + make_interval(days => ttl), review_notes = p_notes
     where id = p_id;
  else
    update public.listings set status = 'draft', review_notes = p_notes where id = p_id;
  end if;
end $$;

create or replace function public.set_user_ban(p_user_id uuid, p_banned boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_admin();
  update public.profiles
     set banned_at = case when p_banned then now() end,
         ban_reason = case when p_banned then p_reason end
   where id = p_user_id;
  if p_banned then
    update public.listings
       set status = 'removed', review_notes = 'Account suspended: ' || coalesce(p_reason, '')
     where owner_id = p_user_id and status in ('active', 'pending', 'draft');
  end if;
end $$;

create or replace function public.resolve_report(p_id uuid, p_status public.report_status, p_notes text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_admin();
  update public.reports
     set status = p_status, resolution_notes = p_notes, resolved_by = auth.uid(), resolved_at = now()
   where id = p_id;
end $$;

-- ---------------------------------------------------------------------------
-- Discovery
-- ---------------------------------------------------------------------------
create or replace function public.search_listings(
  p_min_lat double precision default null,
  p_min_lng double precision default null,
  p_max_lat double precision default null,
  p_max_lng double precision default null,
  p_lat double precision default null,
  p_lng double precision default null,
  p_radius_m integer default null,
  p_region public.ghana_region default null,
  p_types public.property_type[] default null,
  p_min_rent numeric default null,
  p_max_rent numeric default null,
  p_max_advance integer default null,
  p_min_bedrooms integer default null,
  p_amenities text[] default null,
  p_sort text default 'relevance',
  p_limit integer default 50,
  p_offset integer default 0
)
returns table (
  id uuid,
  type public.property_type,
  bedrooms smallint,
  bathrooms smallint,
  rent_ghs numeric,
  advance_months smallint,
  deposit_ghs numeric,
  town text,
  region public.ghana_region,
  latitude double precision,
  longitude double precision,
  cover_photo_path text,
  photo_count integer,
  amenities text[],
  is_featured boolean,
  owner_verified boolean,
  distance_m double precision,
  published_at timestamptz
)
language sql stable security definer set search_path = public, extensions, pg_temp as $$
  with origin as (
    select case when p_lat is not null and p_lng is not null
                then st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography end as g
  ),
  hits as (
    select l.*,
           (l.featured_until is not null and l.featured_until > now()) as featured,
           case when o.g is not null then st_distance(l.location, o.g) end as dist
      from public.listings l
      cross join origin o
     where l.status = 'active'
       and (p_min_lat is null or l.location && st_makeenvelope(p_min_lng, p_min_lat, p_max_lng, p_max_lat, 4326)::geography)
       and (o.g is null or p_radius_m is null or st_dwithin(l.location, o.g, p_radius_m))
       and (p_region is null or l.region = p_region)
       and (p_types is null or cardinality(p_types) = 0 or l.type = any (p_types))
       and (p_min_rent is null or l.rent_ghs >= p_min_rent)
       and (p_max_rent is null or l.rent_ghs <= p_max_rent)
       and (p_max_advance is null or l.advance_months <= p_max_advance)
       and (p_min_bedrooms is null or coalesce(l.bedrooms, 1) >= p_min_bedrooms)
       and (p_amenities is null or l.amenities @> p_amenities)
  )
  select h.id, h.type, h.bedrooms, h.bathrooms, h.rent_ghs, h.advance_months, h.deposit_ghs,
         h.town, h.region,
         st_y(h.location::geometry), st_x(h.location::geometry),
         h.cover_photo_path, h.photo_count, h.amenities, h.featured,
         p.is_verified_landlord, h.dist, h.published_at
    from hits h
    join public.profiles p on p.id = h.owner_id and p.banned_at is null
   order by
     case when p_sort = 'relevance' then h.featured end desc nulls last,
     case when p_sort = 'price_asc' then h.rent_ghs end asc,
     case when p_sort = 'price_desc' then h.rent_ghs end desc,
     case when p_sort in ('relevance', 'distance') then h.dist end asc nulls last,
     h.published_at desc nulls last,
     h.id
   limit least(greatest(coalesce(p_limit, 50), 1), 500)
  offset greatest(coalesce(p_offset, 0), 0);
$$;

-- Nearest active listings for the on-device alert engine, pre-filtered by the caller's alert prefs.
create or replace function public.fence_candidates(
  p_lat double precision,
  p_lng double precision,
  p_radius_m integer default 5000,
  p_limit integer default 60
)
returns table (
  id uuid,
  latitude double precision,
  longitude double precision,
  rent_ghs numeric,
  advance_months smallint,
  type public.property_type,
  bedrooms smallint,
  town text,
  is_featured boolean,
  cover_photo_path text,
  distance_m double precision
)
language sql stable security definer set search_path = public, extensions, pg_temp as $$
  with origin as (select st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography as g),
  prefs as (select * from public.alert_prefs where user_id = auth.uid())
  select l.id, st_y(l.location::geometry), st_x(l.location::geometry), l.rent_ghs, l.advance_months,
         l.type, l.bedrooms, l.town,
         (l.featured_until is not null and l.featured_until > now()),
         l.cover_photo_path,
         st_distance(l.location, o.g)
    from public.listings l
    cross join origin o
    left join prefs pr on true
    join public.profiles owner on owner.id = l.owner_id and owner.banned_at is null
   where l.status = 'active'
     and st_dwithin(l.location, o.g, least(greatest(p_radius_m, 500), 15000))
     and l.owner_id is distinct from auth.uid()
     and (pr.user_id is null or cardinality(pr.types) = 0 or l.type = any (pr.types))
     and (pr.min_rent is null or l.rent_ghs >= pr.min_rent)
     and (pr.max_rent is null or l.rent_ghs <= pr.max_rent)
   order by st_distance(l.location, o.g)
   limit least(greatest(coalesce(p_limit, 60), 1), 100);
$$;

-- Everything the listing screen needs in one round trip.
create or replace function public.listing_detail(p_id uuid)
returns jsonb language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select jsonb_build_object(
    'id', l.id,
    'status', l.status,
    'type', l.type,
    'bedrooms', l.bedrooms,
    'bathrooms', l.bathrooms,
    'rent_ghs', l.rent_ghs,
    'advance_months', l.advance_months,
    'deposit_ghs', l.deposit_ghs,
    'amenities', l.amenities,
    'description', l.description,
    'available_from', l.available_from,
    'town', l.town,
    'region', l.region,
    'latitude', st_y(l.location::geometry),
    'longitude', st_x(l.location::geometry),
    'is_featured', (l.featured_until is not null and l.featured_until > now()),
    'published_at', l.published_at,
    'expires_at', l.expires_at,
    'is_owner', l.owner_id = auth.uid(),
    'is_favorite', exists (select 1 from public.favorites f where f.listing_id = l.id and f.user_id = auth.uid()),
    'property', jsonb_build_object(
      'name', p.name, 'digital_address', p.digital_address, 'district', p.district, 'landmark', p.landmark
    ),
    'photos', coalesce((
      select jsonb_agg(jsonb_build_object('path', ph.path, 'width', ph.width, 'height', ph.height, 'blurhash', ph.blurhash)
                       order by ph.position, ph.created_at)
        from public.listing_photos ph where ph.listing_id = l.id
    ), '[]'::jsonb),
    'landlord', jsonb_build_object(
      'id', o.id,
      'full_name', o.full_name,
      'avatar_path', o.avatar_path,
      'is_verified', o.is_verified_landlord,
      'is_caretaker', 'caretaker' = any (o.roles) and not ('landlord' = any (o.roles)),
      'member_since', o.created_at,
      'live_listings', (select count(*) from public.listings x where x.owner_id = o.id and x.status = 'active')
    )
  )
  from public.listings l
  join public.properties p on p.id = l.property_id
  join public.profiles o on o.id = l.owner_id
  where l.id = p_id
    and (l.status = 'active' or l.owner_id = auth.uid() or public.is_admin());
$$;

-- Public face of a profile (no phone number).
create or replace view public.public_profiles as
  select id, full_name, avatar_path, is_verified_landlord, created_at
    from public.profiles
   where banned_at is null;

-- ---------------------------------------------------------------------------
-- Leads & contact (phone numbers only for signed-in users, rate limited)
-- ---------------------------------------------------------------------------
create or replace function public.record_lead(p_listing_id uuid, p_kind public.lead_kind)
returns void language plpgsql security definer set search_path = '' as $$
declare
  owner uuid;
begin
  select owner_id into owner from public.listings where id = p_listing_id and status = 'active';
  if owner is null or owner = auth.uid() then return; end if;
  insert into public.listing_leads (listing_id, user_id, kind) values (p_listing_id, auth.uid(), p_kind);
  if p_kind = 'view' then
    update public.listings set view_count = view_count + 1 where id = p_listing_id;
  end if;
end $$;

create or replace function public.reveal_contact(p_listing_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  owner_phone text;
  reveals_today integer;
begin
  if not public.is_full_user() then
    raise exception 'Verify your phone number to contact landlords' using errcode = '42501';
  end if;
  if exists (select 1 from public.profiles where id = auth.uid() and banned_at is not null) then
    raise exception 'Your account is suspended' using errcode = '42501';
  end if;
  select count(*) into reveals_today from public.listing_leads
   where user_id = auth.uid() and kind = 'contact_reveal' and created_at > now() - interval '24 hours';
  if reveals_today >= 30 then
    raise exception 'Daily contact limit reached. Try again tomorrow or use in-app chat.' using errcode = '54000';
  end if;
  select o.phone into owner_phone
    from public.listings l join public.profiles o on o.id = l.owner_id
   where l.id = p_listing_id and l.status = 'active' and o.banned_at is null;
  if owner_phone is null then
    raise exception 'Listing not available' using errcode = 'P0002';
  end if;
  perform public.record_lead(p_listing_id, 'contact_reveal');
  return jsonb_build_object('phone', owner_phone, 'whatsapp', replace(owner_phone, '+', ''));
end $$;

-- ---------------------------------------------------------------------------
-- Messaging
-- ---------------------------------------------------------------------------
create or replace function public.start_conversation(p_listing_id uuid, p_body text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  l public.listings;
  conv uuid;
begin
  if not public.is_full_user() then
    raise exception 'Verify your phone number to message landlords' using errcode = '42501';
  end if;
  if exists (select 1 from public.profiles where id = auth.uid() and banned_at is not null) then
    raise exception 'Your account is suspended' using errcode = '42501';
  end if;
  select * into l from public.listings where id = p_listing_id and status = 'active';
  if not found then raise exception 'Listing not available' using errcode = 'P0002'; end if;
  if l.owner_id = auth.uid() then raise exception 'This is your own listing' using errcode = '22023'; end if;

  insert into public.conversations (listing_id, tenant_id, landlord_id)
  values (l.id, auth.uid(), l.owner_id)
  on conflict (listing_id, tenant_id) do update set listing_id = excluded.listing_id
  returning id into conv;

  insert into public.messages (conversation_id, sender_id, body) values (conv, auth.uid(), p_body);
  perform public.record_lead(l.id, 'chat');
  return conv;
end $$;

create or replace function public.messages_after_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.conversations c
     set last_message_at = new.created_at,
         last_message_preview = left(new.body, 140),
         tenant_unread = case when new.sender_id = c.landlord_id then c.tenant_unread + 1 else c.tenant_unread end,
         landlord_unread = case when new.sender_id = c.tenant_id then c.landlord_unread + 1 else c.landlord_unread end
   where c.id = new.conversation_id;
  return null;
end $$;

create trigger messages_after_insert after insert on public.messages
  for each row execute function public.messages_after_insert();

create or replace function public.mark_conversation_read(p_conversation_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  c public.conversations;
begin
  select * into c from public.conversations where id = p_conversation_id;
  if not found or auth.uid() not in (c.tenant_id, c.landlord_id) then
    raise exception 'Conversation not found' using errcode = 'P0002';
  end if;
  update public.messages set read_at = now()
   where conversation_id = c.id and sender_id <> auth.uid() and read_at is null;
  update public.conversations
     set tenant_unread = case when auth.uid() = c.tenant_id then 0 else tenant_unread end,
         landlord_unread = case when auth.uid() = c.landlord_id then 0 else landlord_unread end
   where id = c.id;
end $$;

-- ---------------------------------------------------------------------------
-- Viewings
-- ---------------------------------------------------------------------------
-- SECURITY INVOKER on purpose: current_user must be the real caller for the checks below.
create or replace function public.viewings_guard()
returns trigger language plpgsql set search_path = '' as $$
declare
  actor uuid := auth.uid();
begin
  if tg_op = 'INSERT' then
    select owner_id into new.landlord_id from public.listings where id = new.listing_id and status = 'active';
    if new.landlord_id is null then raise exception 'Listing not available' using errcode = 'P0002'; end if;
    if new.landlord_id = new.tenant_id then raise exception 'This is your own listing' using errcode = '22023'; end if;
    if new.proposed_for < now() then raise exception 'Pick a time in the future' using errcode = '22023'; end if;
    new.status := 'requested';
    return new;
  end if;

  if public.is_trusted_context() then return new; end if;

  if new.listing_id <> old.listing_id or new.tenant_id <> old.tenant_id or new.landlord_id <> old.landlord_id then
    raise exception 'Cannot move a viewing to another listing' using errcode = '42501';
  end if;
  if new.status is distinct from old.status then
    if actor = old.landlord_id and new.status in ('confirmed', 'declined', 'done') then
      null;
    elsif actor = old.tenant_id and new.status = 'cancelled' then
      null;
    else
      raise exception 'You cannot set this viewing to %', new.status using errcode = '42501';
    end if;
  end if;
  if new.proposed_for <> old.proposed_for and (actor <> old.tenant_id or old.status <> 'requested') then
    raise exception 'Only the tenant can reschedule a pending request' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger viewings_guard before insert or update on public.viewings
  for each row execute function public.viewings_guard();

-- ---------------------------------------------------------------------------
-- Reports: three different people flagging a listing as agent/commission/scam
-- pulls it back into the moderation queue automatically.
-- ---------------------------------------------------------------------------
create or replace function public.reports_after_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  distinct_reporters integer;
begin
  if new.listing_id is null then return null; end if;
  select count(distinct reporter_id) into distinct_reporters
    from public.reports
   where listing_id = new.listing_id
     and reason in ('agent', 'commission', 'scam')
     and status = 'open';
  if distinct_reporters >= 3 then
    update public.listings
       set status = 'pending', review_notes = 'Auto-hidden after multiple agent/scam reports'
     where id = new.listing_id and status = 'active';
  end if;
  return null;
end $$;

create or replace function public.reports_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.listing_id is not null and new.reported_user_id is null then
    select owner_id into new.reported_user_id from public.listings where id = new.listing_id;
  end if;
  if new.reported_user_id = new.reporter_id then
    raise exception 'You cannot report yourself' using errcode = '22023';
  end if;
  new.status := 'open';
  return new;
end $$;

create trigger reports_before_insert before insert on public.reports
  for each row execute function public.reports_before_insert();
create trigger reports_after_insert after insert on public.reports
  for each row execute function public.reports_after_insert();

-- ---------------------------------------------------------------------------
-- Saved-search matching (used by the notify-saved-searches Edge Function)
-- ---------------------------------------------------------------------------
create or replace function public.saved_search_matches(p_listing_id uuid)
returns table (search_id uuid, user_id uuid, name text)
language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select s.id, s.user_id, s.name
    from public.listings l
    join public.saved_searches s on s.notify
   where l.id = p_listing_id
     and l.status = 'active'
     and s.user_id <> l.owner_id
     and (s.region is null or s.region = l.region)
     and (s.center is null or st_dwithin(l.location, s.center, s.radius_m))
     and (cardinality(s.types) = 0 or l.type = any (s.types))
     and (s.min_rent is null or l.rent_ghs >= s.min_rent)
     and (s.max_rent is null or l.rent_ghs <= s.max_rent)
     and (s.max_advance is null or l.advance_months <= s.max_advance)
     and (cardinality(s.amenities) = 0 or l.amenities @> s.amenities);
$$;

-- ---------------------------------------------------------------------------
-- Housekeeping (scheduled by pg_cron in the next migration)
-- ---------------------------------------------------------------------------
create or replace function public.expire_listings()
returns integer language sql security definer set search_path = '' as $$
  with expired as (
    update public.listings set status = 'expired'
     where status = 'active' and expires_at < now()
    returning 1
  )
  select count(*)::integer from expired;
$$;
