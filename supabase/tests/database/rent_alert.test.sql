-- pgTAP suite: run with `supabase test db` (after `supabase db reset`, which loads seed.sql).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(22);

-- Fixed ids from seed.sql
\set landlord   '''00000000-0000-4000-a000-000000000001'''
\set landlord2  '''00000000-0000-4000-a000-000000000002'''
\set tenant     '''00000000-0000-4000-a000-000000000010'''
\set unverified '''00000000-0000-4000-a000-000000000011'''

-- ===========================================================================
-- Anonymous visitors
-- ===========================================================================
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';

select is((select count(*)::int from listings where status <> 'active'), 0,
  'anon sees no non-active listings');
select ok((select count(*) from listings) >= 25, 'anon can browse active listings');
select throws_ok($$ select phone from profiles $$, '42501', null, 'anon cannot read profiles');
select ok((select count(*) from public_profiles) > 0, 'anon can read public profiles (no phone column)');

select is(
  (select town from search_listings(p_lat => 5.6351, p_lng => -0.1281, p_radius_m => 800, p_sort => 'distance') limit 1),
  'Spintex', 'radius search returns the nearest Spintex listing first');
select ok(
  (select bool_and(distance_m <= 800) from search_listings(p_lat => 5.6351, p_lng => -0.1281, p_radius_m => 800)),
  'radius search never returns listings outside the radius');
select is(
  (select is_featured from search_listings(p_region => 'greater_accra') limit 1), true,
  'relevance sort puts featured listings first');

reset role;

-- ===========================================================================
-- Anonymous (browsing) session vs phone-verified tenant
-- ===========================================================================
set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', :tenant, 'role', 'authenticated', 'is_anonymous', true)::text, true);
select throws_ok(
  format('select reveal_contact(%L)', (select id from listings where town = 'Madina' limit 1)),
  '42501', null, 'anonymous sessions cannot reveal landlord phone numbers');

select set_config('request.jwt.claims',
  json_build_object('sub', :tenant, 'role', 'authenticated', 'is_anonymous', false)::text, true);
select is(
  (select reveal_contact(id) ->> 'phone' from listings where town = 'East Legon' limit 1),
  '+233240000001', 'a verified tenant can reveal the landlord phone number');

select is((select count(*)::int from profiles), 1, 'a tenant only sees their own profile row');
select is((select count(*)::int from landlord_verifications), 0, 'a tenant cannot see other verifications');
select throws_ok($$ update profiles set is_verified_landlord = true $$, '42501', null,
  'users cannot mark themselves as verified landlords');

update alert_prefs set max_rent = 1000 where user_id = auth.uid();
select ok(
  (select bool_and(rent_ghs <= 1000) from fence_candidates(5.6351, -0.1281, 5000)),
  'fence candidates honour the tenant''s alert price filter');
select ok(
  (select count(*) from fence_candidates(5.6351, -0.1281, 5000)) between 1 and 60,
  'fence candidates are returned for the Spintex corridor');

select lives_ok(
  format($q$ select start_conversation(%L, 'Hello, is the room still available?') $q$,
         (select id from listings where town = 'Madina' limit 1)),
  'a verified tenant can start a conversation');

reset role;
select is(
  (select landlord_unread from conversations order by created_at desc limit 1), 1,
  'the landlord has one unread message');

-- ===========================================================================
-- Landlords
-- ===========================================================================
set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', :landlord, 'role', 'authenticated', 'is_anonymous', false)::text, true);

select throws_ok(
  format($q$ insert into listings (property_id, owner_id, type, rent_ghs, advance_months, description, status)
            values (%L, %L, 'single_room', 500, 12, 'A clean single room near the main road with water.', 'active') $q$,
         (select id from properties where name = 'Mensah House'), :landlord),
  '42501', null, 'landlords cannot insert a listing straight into active');

insert into listings (property_id, owner_id, type, rent_ghs, advance_months, description)
values ((select id from properties where name = 'Mensah House'), :landlord, 'single_room', 500, 12,
        'A clean single room near the main road with water.');

select throws_ok(
  $$ update listings set status = 'active' where status = 'draft' $$,
  '42501', null, 'landlords cannot flip a draft to active without publish_listing()');

select throws_ok(
  $$ select publish_listing((select id from listings where status = 'draft' limit 1)) $$,
  '23514', null, 'publishing requires at least 4 photos');

-- RLS silently filters rows the landlord does not own.
update listings set rent_ghs = 1 where owner_id = :landlord2;

-- Unverified landlord cannot publish
reset role;
select is((select count(*)::int from listings where owner_id = :landlord2 and rent_ghs = 1), 0,
  'a landlord cannot edit another landlord''s listings');
insert into properties (owner_id, name, location, region, town, status)
values (:unverified, 'Frimpong House', st_setsrid(st_makepoint(-0.17, 5.67), 4326)::geography, 'greater_accra', 'Madina', 'approved');
insert into listings (property_id, owner_id, type, rent_ghs, advance_months, description, status)
values ((select id from properties where name = 'Frimpong House'), :unverified, 'single_room', 400, 12,
        'Single room in a quiet compound near the junction.', 'draft');

set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', :unverified, 'role', 'authenticated', 'is_anonymous', false)::text, true);
select throws_ok(
  $$ select publish_listing((select id from listings where owner_id = auth.uid() limit 1)) $$,
  '42501', null, 'unverified landlords cannot publish');

-- ===========================================================================
-- Trust & safety: 3 distinct agent/scam reports pull a listing from the map
-- ===========================================================================
reset role;
insert into reports (reporter_id, listing_id, reason)
select r, (select id from listings where town = 'Osu' limit 1), 'agent'
from unnest(array[:tenant, :unverified, :landlord2]::uuid[]) as r;
select is((select status::text from listings where town = 'Osu' limit 1), 'pending',
  'three agent reports from different people send a listing back to moderation');

select * from finish();
rollback;
