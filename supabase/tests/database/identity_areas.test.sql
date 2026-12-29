-- pgTAP: biometric Ghana Card checks (L.I. 2523) and area alerts.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(17);

\set landlord '''00000000-0000-4000-a000-000000000001'''
\set tenant   '''00000000-0000-4000-a000-000000000010'''
\set adjoa    '''00000000-0000-4000-a000-000000000011'''
\set admin    '''00000000-0000-4000-a000-000000000099'''

create temp table t_ids (name text primary key, id uuid);
insert into t_ids select 'adjoa', id from landlord_verifications where user_id = :adjoa;
grant select on t_ids to authenticated;

-- ---------------------------------------------------------------------------
-- Nobody can approve without a biometric match
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', :admin, 'role', 'authenticated', 'is_anonymous', false)::text, true);
select throws_ok(
  $$ select review_verification((select id from t_ids where name = 'adjoa'), true, null) $$,
  '42501', 'Approve only after a successful biometric match with the National Identity Register',
  'the team cannot approve a check the provider has not matched');

select set_config('request.jwt.claims',
  json_build_object('sub', :adjoa, 'role', 'authenticated', 'is_anonymous', false)::text, true);
select throws_ok(
  $$ select apply_identity_result((select id from t_ids where name = 'adjoa'), 'match', 'x', 'x', 99, 'Adjoa Frimpong', true) $$,
  '42501', null,
  'a landlord cannot record their own identity result');
select is((select match_result from landlord_verifications where user_id = auth.uid()), 'unavailable',
  'a landlord can see the result of their own check');
reset role;

-- ---------------------------------------------------------------------------
-- The Edge Function records the provider answer
-- ---------------------------------------------------------------------------
select is(
  apply_identity_result((select id from t_ids where name = 'adjoa'), 'match', 'sandbox', 'ref-1', 97.5, 'Adjoa Frimpong', true),
  'approved'::review_status, 'a matched check with the same name approves at once');
select ok((select is_verified_landlord from profiles where id = :adjoa), 'the landlord is now verified');
select is(
  (select count(*)::int from notification_outbox where user_id = :adjoa and kind = 'verification_approved'), 1,
  'the landlord hears that they are verified');

insert into landlord_verifications (user_id, kind, legal_name, ghana_card_last4, ghana_card_hash, consent_at)
values (:tenant, 'landlord', 'Yaw Asante', '1234', 'hash-yaw-1', now());
insert into t_ids select 'yaw1', id from landlord_verifications where ghana_card_hash = 'hash-yaw-1';
select throws_ok(
  $$ insert into landlord_verifications (user_id, kind, legal_name, ghana_card_last4, ghana_card_hash)
     values ('00000000-0000-4000-a000-000000000010', 'landlord', 'Yaw Asante', '1234', 'hash-yaw-2') $$,
  '23505', null, 'only one open check per person');

select is(
  apply_identity_result((select id from t_ids where name = 'yaw1'), 'match', 'sandbox', 'ref-2', 96, 'Kofi Asante Mensah', false),
  'pending'::review_status, 'a match with a different register name waits for the team');
select is(
  apply_identity_result((select id from t_ids where name = 'yaw1'), 'no_match', 'sandbox', 'ref-3', 12, null, false),
  'rejected'::review_status, 'a selfie that does not match is declined');
select ok(
  (select review_notes like 'Your selfie did not match%' from landlord_verifications where id = (select id from t_ids where name = 'yaw1')),
  'the landlord is told how to try again');
select ok(not (select is_verified_landlord from profiles where id = :tenant), 'a declined check does not verify anyone');

select lives_ok(
  $$ insert into landlord_verifications (user_id, kind, legal_name, ghana_card_last4, ghana_card_hash)
     values ('00000000-0000-4000-a000-000000000010', 'landlord', 'Yaw Asante', '1234', 'hash-yaw-3') $$,
  'after a decline the person can try again');
select is((select method from landlord_verifications where ghana_card_hash = 'hash-yaw-3'), 'nia_biometric',
  'new checks are biometric by default');

-- ---------------------------------------------------------------------------
-- Area alerts
-- ---------------------------------------------------------------------------
insert into saved_searches (user_id, name, region, notify)
select :tenant, 'All of ' || region::text, region, true
  from listings where owner_id = :landlord and status = 'active' and town = 'Spintex' limit 1;
insert into listings (property_id, owner_id, type, rent_ghs, advance_months, description, status)
select property_id, :landlord, 'chamber_hall', 950, 12,
       'Chamber and hall with a porch, prepaid meter and a quiet compound.', 'draft'
  from listings where owner_id = :landlord and status = 'active' and town = 'Spintex' limit 1;
update listings set status = 'active', published_at = now(), expires_at = now() + interval '30 days'
 where owner_id = :landlord and rent_ghs = 950 and status = 'draft';
select ok(
  exists (select 1 from notification_outbox where user_id = :tenant and kind = 'saved_search_match'
             and data ->> 'search_name' like 'All of %'),
  'a whole-region area alert matches a new place anywhere in that region');

set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', :tenant, 'role', 'authenticated', 'is_anonymous', false)::text, true);
select is(
  (select saved_search_detail(id) ->> 'name' from saved_searches where name = 'Near work, Spintex'),
  'Near work, Spintex', 'a person can open their own area to edit it');
reset role;

set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', :landlord, 'role', 'authenticated', 'is_anonymous', false)::text, true);
select is(
  saved_search_detail((select id from saved_searches where user_id = :tenant and name = 'Near work, Spintex')),
  null, 'nobody else can open that area');
reset role;

insert into saved_searches (user_id, name, center, radius_m)
select :tenant, 'Area ' || g, 'SRID=4326;POINT(-0.1 5.6)'::geography, 1000
  from generate_series(1, 20 - (select count(*)::int from saved_searches where user_id = :tenant)) as g;
select throws_ok(
  $$ insert into saved_searches (user_id, name, center, radius_m)
     values ('00000000-0000-4000-a000-000000000010', 'One too many', 'SRID=4326;POINT(-0.1 5.6)'::geography, 1000) $$,
  '23514', 'You can watch up to 20 areas. Remove one to add another.',
  'a person can watch up to 20 areas');

select * from finish();
rollback;
