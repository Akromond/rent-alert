-- pgTAP: notification outbox triggers, saved-place watch, expiry reminders, payments, push tokens.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(17);

\set landlord   '''00000000-0000-4000-a000-000000000001'''
\set tenant     '''00000000-0000-4000-a000-000000000010'''

-- A Spintex listing owned by the verified landlord, used throughout.
create temp table t_listing as
  select id, property_id from listings
   where owner_id = :landlord and status = 'active' and town = 'Spintex'
   order by rent_ghs limit 1;
grant select on t_listing to authenticated;

-- ---------------------------------------------------------------------------
-- Chat and viewings
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', :tenant, 'role', 'authenticated', 'is_anonymous', false)::text, true);

select ok(start_conversation((select id from t_listing), 'Hello, is the room still available?') is not null,
  'tenant can start a conversation');
insert into viewings (listing_id, tenant_id, proposed_for)
values ((select id from t_listing), auth.uid(), now() + interval '2 days');
insert into favorites (user_id, listing_id) values (auth.uid(), (select id from t_listing)) on conflict do nothing;
select throws_ok($$ select count(*) from notification_outbox $$, '42501', null,
  'users cannot read the notification outbox');
select lives_ok($$ update profiles set preferred_language = 'tw' where id = auth.uid() $$,
  'users can choose Twi as their language');
select throws_ok($$ update profiles set preferred_language = 'xx' where id = auth.uid() $$, '23514', null,
  'unknown languages are rejected');
select lives_ok($$ select register_push_token('ExponentPushToken[shared-device]', 'android') $$,
  'tenant registers a push token');
reset role;

select is(
  (select kind from notification_outbox where user_id = :landlord and data ->> 'preview' like 'Hello, is the room%'),
  'message', 'a new message queues a push for the landlord');
select is(
  (select count(*)::int from notification_outbox where user_id = :landlord and kind = 'viewing_requested'), 1,
  'a viewing request queues a push for the landlord');

set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', :landlord, 'role', 'authenticated', 'is_anonymous', false)::text, true);
update viewings set status = 'confirmed' where listing_id = (select id from t_listing);
select lives_ok($$ select register_push_token('ExponentPushToken[shared-device]', 'android') $$,
  'the same device can be signed in by another person');
reset role;

select is(
  (select count(*)::int from notification_outbox where user_id = :tenant and kind = 'viewing_confirmed'), 1,
  'a confirmed viewing queues a push for the tenant');
select is((select user_id from push_tokens where token = 'ExponentPushToken[shared-device]'), :landlord::uuid,
  'a push token moves to whoever signed in last');

-- ---------------------------------------------------------------------------
-- Saved places and saved searches
-- ---------------------------------------------------------------------------
update listings set rent_ghs = rent_ghs - 50 where id = (select id from t_listing);
select is(
  (select count(*)::int from notification_outbox where user_id = :tenant and kind = 'favorite_price_changed'), 1,
  'people who saved a place hear about a rent change');

insert into saved_searches (user_id, name, center, radius_m)
select :tenant, 'Test area', location, 2000 from properties where id = (select property_id from t_listing);
insert into listings (property_id, owner_id, type, rent_ghs, advance_months, description, status)
select property_id, :landlord, 'single_room_sc', 700, 12,
       'Bright single room self-contained with its own meter and running water.', 'draft'
  from t_listing;
update listings set status = 'active', published_at = now(), expires_at = now() + interval '30 days'
 where owner_id = :landlord and rent_ghs = 700 and status = 'draft';
select ok(
  exists (select 1 from notification_outbox where user_id = :tenant and kind = 'saved_search_match'
             and data ->> 'search_name' = 'Test area'),
  'a new listing in a saved search area queues a push for the tenant');

update listings set status = 'rented' where id = (select id from t_listing);
select is(
  (select count(*)::int from notification_outbox where user_id = :tenant and kind = 'favorite_unavailable'), 1,
  'people who saved a place hear when it is rented');

-- ---------------------------------------------------------------------------
-- Expiry reminders and payments
-- ---------------------------------------------------------------------------
update listings set expires_at = now() + interval '3 days', expiry_reminded_at = null
 where owner_id = :landlord and rent_ghs = 700;
select ok(queue_expiry_reminders() >= 1, 'listings close to expiry get a reminder');
select is(queue_expiry_reminders(), 0, 'the reminder is sent once, not on every run');

insert into payments (user_id, kind, listing_id, amount_ghs, days, paystack_reference)
select :landlord, 'boost', id, 25, 7, 'ref-good' from listings where owner_id = :landlord and rent_ghs = 700;
select is(complete_payment('ref-good', true, 2500, '{}') || '/' || complete_payment('ref-good', true, 2500, '{}'),
  'success/success', 'a payment completes once and repeat webhooks are harmless');
select ok(
  (select featured_until > now() + interval '6 days' from listings where owner_id = :landlord and rent_ghs = 700),
  'a paid boost features the listing for its days');

select * from finish();
rollback;
