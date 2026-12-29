-- Rent Alert: core schema
-- Direct landlord ↔ tenant rentals across Ghana. PostGIS powers radius search and proximity alerts.

create extension if not exists postgis with schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Enums (keys mirror packages/shared/src/ghana.ts)
-- ---------------------------------------------------------------------------
create type public.user_role as enum ('tenant', 'landlord', 'caretaker', 'admin');
create type public.app_mode as enum ('tenant', 'landlord');
create type public.verification_kind as enum ('landlord', 'caretaker');
create type public.review_status as enum ('pending', 'approved', 'rejected');
create type public.listing_status as enum ('draft', 'pending', 'active', 'rented', 'expired', 'removed');
create type public.property_type as enum (
  'single_room', 'single_room_sc', 'chamber_hall', 'chamber_hall_sc', 'apartment', 'house'
);
create type public.ghana_region as enum (
  'greater_accra', 'ashanti', 'western', 'western_north', 'central', 'eastern', 'volta', 'oti',
  'northern', 'savannah', 'north_east', 'upper_east', 'upper_west', 'bono', 'bono_east', 'ahafo'
);
create type public.property_doc_kind as enum ('ownership', 'caretaker_authorization');
create type public.alert_source as enum ('geofence', 'location', 'saved_search');
create type public.viewing_status as enum ('requested', 'confirmed', 'declined', 'cancelled', 'done');
create type public.report_reason as enum (
  'agent', 'commission', 'scam', 'already_rented', 'wrong_info', 'inappropriate', 'other'
);
create type public.report_status as enum ('open', 'actioned', 'dismissed');
create type public.lead_kind as enum ('view', 'contact_reveal', 'call', 'whatsapp', 'chat', 'directions', 'alert_open');
create type public.payment_kind as enum ('boost', 'premium');
create type public.payment_status as enum ('pending', 'success', 'failed', 'abandoned');

-- ---------------------------------------------------------------------------
-- Shared helpers
-- ---------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id                   uuid primary key references auth.users (id) on delete cascade,
  full_name            text check (char_length(full_name) <= 80),
  phone                text unique,
  avatar_path          text,
  roles                public.user_role[] not null default '{tenant}',
  active_mode          public.app_mode not null default 'tenant',
  is_verified_landlord boolean not null default false,
  listing_cap          integer not null default 10 check (listing_cap >= 0),
  premium_until        timestamptz,
  banned_at            timestamptz,
  ban_reason           text,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Identity checks for landlords/caretakers. Full Ghana Card number is encrypted by the
-- `submit-verification` Edge Function; the DB only keeps ciphertext, last 4 and a peppered hash.
create table public.landlord_verifications (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references public.profiles (id) on delete cascade,
  kind                 public.verification_kind not null default 'landlord',
  legal_name           text not null check (char_length(legal_name) between 3 and 120),
  ghana_card_last4     text not null check (ghana_card_last4 ~ '^\d{4}$'),
  ghana_card_hash      text not null,
  ghana_card_cipher    text,
  card_front_path      text not null,
  card_back_path       text not null,
  selfie_path          text not null,
  status               public.review_status not null default 'pending',
  reviewer_id          uuid references public.profiles (id),
  review_notes         text,
  submitted_at         timestamptz not null default now(),
  reviewed_at          timestamptz
);
create index landlord_verifications_user_idx on public.landlord_verifications (user_id, submitted_at desc);
create index landlord_verifications_pending_idx on public.landlord_verifications (submitted_at) where status = 'pending';
-- One Ghana Card can back only one approved account.
create unique index landlord_verifications_card_once on public.landlord_verifications (ghana_card_hash)
  where status = 'approved';

-- ---------------------------------------------------------------------------
-- Properties (a building/compound) and their proof documents
-- ---------------------------------------------------------------------------
create table public.properties (
  id               uuid primary key default gen_random_uuid(),
  owner_id         uuid not null references public.profiles (id) on delete cascade,
  name             text not null check (char_length(name) between 2 and 80),
  location         extensions.geography(Point, 4326) not null,
  digital_address  text check (digital_address ~ '^[A-Z]{2}-\d{3,4}-\d{3,4}$'),
  region           public.ghana_region not null,
  district         text,
  town             text not null,
  landmark         text,
  status           public.review_status not null default 'pending',
  review_notes     text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index properties_owner_idx on public.properties (owner_id);
create index properties_location_gix on public.properties using gist (location);
create trigger properties_touch before update on public.properties
  for each row execute function public.touch_updated_at();

create table public.property_documents (
  id           uuid primary key default gen_random_uuid(),
  property_id  uuid not null references public.properties (id) on delete cascade,
  kind         public.property_doc_kind not null,
  path         text not null,
  uploaded_at  timestamptz not null default now()
);
create index property_documents_property_idx on public.property_documents (property_id);

-- ---------------------------------------------------------------------------
-- Listings (a rentable unit inside a property)
-- ---------------------------------------------------------------------------
create table public.listings (
  id                uuid primary key default gen_random_uuid(),
  property_id       uuid not null references public.properties (id) on delete cascade,
  owner_id          uuid not null references public.profiles (id) on delete cascade,
  type              public.property_type not null,
  bedrooms          smallint check (bedrooms between 1 and 10),
  bathrooms         smallint check (bathrooms between 0 and 10),
  rent_ghs          numeric(12, 2) not null check (rent_ghs > 0 and rent_ghs <= 1000000),
  advance_months    smallint not null check (advance_months in (1, 3, 6, 12, 18, 24)),
  deposit_ghs       numeric(12, 2) check (deposit_ghs >= 0),
  amenities         text[] not null default '{}',
  description       text not null check (char_length(description) between 30 and 2000),
  available_from    date,
  status            public.listing_status not null default 'draft',
  -- Denormalised from the property so geo search is a single indexed table scan.
  location          extensions.geography(Point, 4326) not null,
  region            public.ghana_region not null,
  town              text not null,
  cover_photo_path  text,
  photo_count       integer not null default 0,
  featured_until    timestamptz,
  published_at      timestamptz,
  expires_at        timestamptz,
  rented_at         timestamptz,
  view_count        integer not null default 0,
  review_notes      text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint listings_bedrooms_required check (type not in ('apartment', 'house') or bedrooms is not null)
);
create index listings_location_gix on public.listings using gist (location) where status = 'active';
create index listings_status_region_idx on public.listings (status, region, rent_ghs);
create index listings_owner_idx on public.listings (owner_id, status);
create index listings_property_idx on public.listings (property_id);
create index listings_expiry_idx on public.listings (expires_at) where status = 'active';
create trigger listings_touch before update on public.listings
  for each row execute function public.touch_updated_at();

create table public.listing_photos (
  id          uuid primary key default gen_random_uuid(),
  listing_id  uuid not null references public.listings (id) on delete cascade,
  path        text not null,
  width       integer,
  height      integer,
  blurhash    text,
  position    smallint not null default 0,
  created_at  timestamptz not null default now()
);
create index listing_photos_listing_idx on public.listing_photos (listing_id, position);

-- ---------------------------------------------------------------------------
-- Tenant side: favourites, saved searches, alert preferences and history
-- ---------------------------------------------------------------------------
create table public.favorites (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  listing_id  uuid not null references public.listings (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, listing_id)
);

create table public.saved_searches (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles (id) on delete cascade,
  name              text not null check (char_length(name) between 1 and 60),
  center            extensions.geography(Point, 4326),
  radius_m          integer check (radius_m between 200 and 50000),
  region            public.ghana_region,
  types             public.property_type[] not null default '{}',
  min_rent          numeric(12, 2),
  max_rent          numeric(12, 2),
  max_advance       smallint,
  amenities         text[] not null default '{}',
  notify            boolean not null default true,
  last_notified_at  timestamptz,
  created_at        timestamptz not null default now(),
  constraint saved_searches_area check (region is not null or (center is not null and radius_m is not null))
);
create index saved_searches_user_idx on public.saved_searches (user_id);
create index saved_searches_center_gix on public.saved_searches using gist (center) where notify;

create table public.alert_prefs (
  user_id           uuid primary key references public.profiles (id) on delete cascade,
  enabled           boolean not null default true,
  radius_m          integer not null default 300 check (radius_m between 100 and 2000),
  driving_mode      boolean not null default false,
  driving_radius_m  integer not null default 600 check (driving_radius_m between 200 and 2000),
  quiet_start       time default '22:00',
  quiet_end         time default '06:30',
  max_per_day       smallint not null default 8 check (max_per_day between 1 and 50),
  types             public.property_type[] not null default '{}',
  min_rent          numeric(12, 2),
  max_rent          numeric(12, 2),
  updated_at        timestamptz not null default now()
);
create trigger alert_prefs_touch before update on public.alert_prefs
  for each row execute function public.touch_updated_at();

create table public.alert_events (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  listing_id  uuid not null references public.listings (id) on delete cascade,
  source      public.alert_source not null,
  distance_m  integer,
  fired_at    timestamptz not null default now(),
  opened_at   timestamptz
);
create index alert_events_user_idx on public.alert_events (user_id, fired_at desc);

-- ---------------------------------------------------------------------------
-- Conversations, viewings, leads
-- ---------------------------------------------------------------------------
create table public.conversations (
  id                    uuid primary key default gen_random_uuid(),
  listing_id            uuid not null references public.listings (id) on delete cascade,
  tenant_id             uuid not null references public.profiles (id) on delete cascade,
  landlord_id           uuid not null references public.profiles (id) on delete cascade,
  last_message_at       timestamptz,
  last_message_preview  text,
  tenant_unread         integer not null default 0,
  landlord_unread       integer not null default 0,
  created_at            timestamptz not null default now(),
  unique (listing_id, tenant_id),
  check (tenant_id <> landlord_id)
);
create index conversations_tenant_idx on public.conversations (tenant_id, last_message_at desc);
create index conversations_landlord_idx on public.conversations (landlord_id, last_message_at desc);

create table public.messages (
  id               uuid primary key default gen_random_uuid(),
  conversation_id  uuid not null references public.conversations (id) on delete cascade,
  sender_id        uuid not null references public.profiles (id) on delete cascade,
  body             text not null check (char_length(body) between 1 and 2000),
  created_at       timestamptz not null default now(),
  read_at          timestamptz
);
create index messages_conversation_idx on public.messages (conversation_id, created_at desc);

create table public.viewings (
  id            uuid primary key default gen_random_uuid(),
  listing_id    uuid not null references public.listings (id) on delete cascade,
  tenant_id     uuid not null references public.profiles (id) on delete cascade,
  landlord_id   uuid not null references public.profiles (id) on delete cascade,
  proposed_for  timestamptz not null,
  note          text check (char_length(note) <= 500),
  status        public.viewing_status not null default 'requested',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index viewings_tenant_idx on public.viewings (tenant_id, proposed_for);
create index viewings_landlord_idx on public.viewings (landlord_id, proposed_for);
create trigger viewings_touch before update on public.viewings
  for each row execute function public.touch_updated_at();

create table public.listing_leads (
  id          bigint generated always as identity primary key,
  listing_id  uuid not null references public.listings (id) on delete cascade,
  user_id     uuid references public.profiles (id) on delete set null,
  kind        public.lead_kind not null,
  created_at  timestamptz not null default now()
);
create index listing_leads_listing_idx on public.listing_leads (listing_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Trust & safety
-- ---------------------------------------------------------------------------
create table public.reports (
  id                uuid primary key default gen_random_uuid(),
  reporter_id       uuid not null references public.profiles (id) on delete cascade,
  listing_id        uuid references public.listings (id) on delete set null,
  reported_user_id  uuid references public.profiles (id) on delete set null,
  reason            public.report_reason not null,
  details           text check (char_length(details) <= 1000),
  status            public.report_status not null default 'open',
  resolution_notes  text,
  resolved_by       uuid references public.profiles (id),
  created_at        timestamptz not null default now(),
  resolved_at       timestamptz,
  check (listing_id is not null or reported_user_id is not null)
);
create index reports_open_idx on public.reports (created_at) where status = 'open';
create index reports_reported_user_idx on public.reports (reported_user_id);

-- ---------------------------------------------------------------------------
-- Push, payments, config
-- ---------------------------------------------------------------------------
create table public.push_tokens (
  token       text primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  platform    text not null check (platform in ('ios', 'android')),
  updated_at  timestamptz not null default now()
);
create index push_tokens_user_idx on public.push_tokens (user_id);

create table public.payments (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references public.profiles (id) on delete cascade,
  kind                public.payment_kind not null,
  listing_id          uuid references public.listings (id) on delete set null,
  amount_ghs          numeric(12, 2) not null check (amount_ghs > 0),
  days                integer not null check (days > 0),
  paystack_reference  text not null unique,
  status              public.payment_status not null default 'pending',
  raw                 jsonb,
  created_at          timestamptz not null default now(),
  paid_at             timestamptz,
  check (kind <> 'boost' or listing_id is not null)
);
create index payments_user_idx on public.payments (user_id, created_at desc);

create table public.app_config (
  key         text primary key,
  value       jsonb not null,
  updated_at  timestamptz not null default now()
);

insert into public.app_config (key, value) values
  ('payments_enabled', 'false'),
  ('premium_enabled', 'false'),
  ('listing_ttl_days', '30'),
  ('boost_plans', '[{"days":7,"amount_ghs":25},{"days":30,"amount_ghs":80}]'),
  ('premium_plans', '[{"days":30,"amount_ghs":15},{"days":90,"amount_ghs":40}]');
