-- Rent Alert: local development seed.
-- All people and phone numbers are fictional. Local OTP codes for these phones are set in
-- supabase/config.jsonc (auth.sms.test_otp); the admin logs in with email + password.

-- ---------------------------------------------------------------------------
-- Users
-- ---------------------------------------------------------------------------
create temporary table seed_people (n int, id uuid, phone text, email text, full_name text, roles public.user_role[], verified boolean);
insert into seed_people values
  (1,  '00000000-0000-4000-a000-000000000001', '233240000001', null, 'Kwame Mensah',      '{tenant,landlord}',  true),
  (2,  '00000000-0000-4000-a000-000000000002', '233240000002', null, 'Akosua Boateng',    '{tenant,landlord}',  true),
  (3,  '00000000-0000-4000-a000-000000000003', '233240000003', null, 'Ibrahim Alhassan',  '{tenant,landlord}',  true),
  (4,  '00000000-0000-4000-a000-000000000004', '233240000004', null, 'Efua Arthur',       '{tenant,landlord}',  true),
  (5,  '00000000-0000-4000-a000-000000000005', '233240000005', null, 'Selorm Agbeko',     '{tenant,landlord}',  true),
  (6,  '00000000-0000-4000-a000-000000000006', '233240000006', null, 'Ama Owusu',         '{tenant,caretaker}', true),
  (10, '00000000-0000-4000-a000-000000000010', '233240000010', null, 'Yaw Asante',        '{tenant}',           false),
  (11, '00000000-0000-4000-a000-000000000011', '233240000011', null, 'Adjoa Frimpong',    '{tenant,landlord}',  false),
  (99, '00000000-0000-4000-a000-000000000099', null, 'admin@rentalert.local', 'Rent Alert Admin', '{tenant,admin}', false);

insert into auth.users (
  instance_id, id, aud, role, email, phone, encrypted_password,
  email_confirmed_at, phone_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change,
  phone_change, phone_change_token, email_change_token_current, reauthentication_token
)
select
  '00000000-0000-0000-0000-000000000000', p.id, 'authenticated', 'authenticated',
  p.email, p.phone,
  case when p.email is not null then extensions.crypt('rentalert-admin', extensions.gen_salt('bf')) else '' end,
  case when p.email is not null then now() end,
  case when p.phone is not null then now() end,
  case when p.email is not null
       then '{"provider":"email","providers":["email"]}'::jsonb
       else '{"provider":"phone","providers":["phone"]}'::jsonb end,
  jsonb_build_object('full_name', p.full_name),
  now() - make_interval(days => 30 + (p.n % 12) * 25), now(), '', '', '', '', '', '', '', ''
from seed_people p;

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), p.id, coalesce(p.email, p.phone),
       case when p.email is not null
            then jsonb_build_object('sub', p.id::text, 'email', p.email, 'email_verified', true)
            else jsonb_build_object('sub', p.id::text, 'phone', p.phone, 'phone_verified', true) end,
       case when p.email is not null then 'email' else 'phone' end, now(), now(), now()
from seed_people p;

-- Profiles were created by the auth trigger; fill in roles and verification.
update public.profiles pr
   set roles = p.roles, is_verified_landlord = p.verified, full_name = p.full_name,
       created_at = now() - make_interval(days => 30 + (p.n % 12) * 25)
  from seed_people p
 where pr.id = p.id;

-- ---------------------------------------------------------------------------
-- Properties
-- ---------------------------------------------------------------------------
create temporary table seed_props (
  key text, owner_n int, name text, lat double precision, lng double precision,
  region public.ghana_region, town text, district text, landmark text, gps text
);

insert into seed_props values
  -- Greater Accra: Spintex Road corridor (drive-test route, west → east)
  ('sp1', 1, 'Nana Ama Court',       5.62830, -0.15580, 'greater_accra', 'Spintex',      'Ledzokuku',      'Behind Coca-Cola roundabout',           'GT-021-4417'),
  ('sp2', 1, 'Adom Villa',           5.63220, -0.14190, 'greater_accra', 'Spintex',      'Ledzokuku',      'Near Flower Pot junction',              'GT-022-7305'),
  ('sp3', 6, 'Grace Compound',       5.63510, -0.12810, 'greater_accra', 'Spintex',      'Ledzokuku',      'Opposite Shell filling station',        'GT-023-1182'),
  ('sp4', 1, 'Ebenezer Apartments',  5.63790, -0.11480, 'greater_accra', 'Spintex',      'Ledzokuku',      'Close to Papaye, Spintex',              'GT-024-5560'),
  ('sp5', 6, 'Sunrise Residence',    5.64020, -0.10010, 'greater_accra', 'Baatsona',     'Ledzokuku',      'Baatsona Total junction',               'GT-025-0934'),
  ('sp6', 1, 'Palm Close',           5.64290, -0.08830, 'greater_accra', 'Sakumono',     'Ledzokuku',      'Near Sakumono Estates gate',            'GT-026-3871'),
  -- Greater Accra: elsewhere
  ('ac1', 1, 'Mensah House',         5.63520, -0.16050, 'greater_accra', 'East Legon',   'La Nkwantanang', 'Off Lagos Avenue',                      'GA-183-8164'),
  ('ac2', 6, 'Owusu Family House',   5.66870, -0.16620, 'greater_accra', 'Madina',       'La Nkwantanang', 'Behind Madina Zongo junction market',   'GM-064-2271'),
  ('ac3', 6, 'Adenta Gardens',       5.70630, -0.16410, 'greater_accra', 'Adenta',       'Adentan',        'SSNIT flats area, near Adenta barrier',  'GD-091-3348'),
  ('ac4', 1, 'Osu Courtyard',        5.55640, -0.18270, 'greater_accra', 'Osu',          'Korle Klottey',  'Two streets from Oxford Street',        'GA-042-6650'),
  ('ac5', 6, 'Dansoman Heights',     5.55010, -0.26480, 'greater_accra', 'Dansoman',     'Ablekuma West',  'Near Dansoman roundabout',              'GA-512-0098'),
  ('ac6', 1, 'Achimota Hills',       5.61490, -0.22810, 'greater_accra', 'Achimota',     'Okaikwei North', 'Near Achimota Mall, Neoplan side',      'GA-301-7720'),
  ('ac7', 6, 'Tema Comm. 25 Homes',  5.70010, -0.00520, 'greater_accra', 'Tema',         'Tema West',      'Community 25, off the motorway',        'GT-305-1149'),
  -- Ashanti: Kumasi
  ('ku1', 2, 'Boateng Residence',    6.67120, -1.62600, 'ashanti', 'Ahodwo',             'Kumasi Metro',   'Near Ahodwo roundabout',                'AK-039-5521'),
  ('ku2', 2, 'Ayeduase Hostel Annex', 6.66830, -1.55290, 'ashanti', 'Ayeduase',          'Oforikrom',      'Five minutes from KNUST gate',          'AK-485-9323'),
  ('ku3', 2, 'Bantama Family House', 6.70110, -1.63420, 'ashanti', 'Bantama',            'Kumasi Metro',   'Behind Komfo Anokye hospital',          'AK-012-4410'),
  ('ku4', 2, 'Asokwa Flats',         6.66700, -1.60700, 'ashanti', 'Asokwa',             'Asokwa',         'Near Asokwa interchange',               'AK-071-2286'),
  -- Northern: Tamale
  ('ta1', 3, 'Alhassan Compound',    9.42780, -0.86290, 'northern', 'Kalpohin',          'Tamale Metro',   'Kalpohin estates, near the mosque',     'NT-0012-3341'),
  ('ta2', 3, 'Vittin Courts',        9.38420, -0.85620, 'northern', 'Vittin',            'Tamale Metro',   'Close to Vittin police station',        'NT-0045-7722'),
  -- Western: Takoradi
  ('wt1', 4, 'Anaji Villa',          4.92210, -1.78100, 'western', 'Anaji',              'Effia-Kwesimintsim', 'Anaji Estates, near the church',    'WS-123-4567'),
  ('wt2', 4, 'Beach Road Apartments', 4.89000, -1.75000, 'western', 'Takoradi',          'Sekondi-Takoradi', 'Off Beach Road',                       'WS-110-2034'),
  -- Central: Cape Coast
  ('cc1', 4, 'Amamoma Lodge',        5.11500, -1.29000, 'central', 'Amamoma',            'Cape Coast Metro', 'Walking distance to UCC old site',    'CC-041-8872'),
  ('cc2', 4, 'Abura Residence',      5.12200, -1.26000, 'central', 'Abura',              'Cape Coast Metro', 'Near Abura junction',                 'CC-066-1129'),
  -- Volta: Ho
  ('ho1', 5, 'Agbeko Villa',         6.61000, 0.47000,  'volta', 'Bankoe',               'Ho Municipal',   'Bankoe, near the sports stadium',       'VH-021-3390');

insert into public.properties (id, owner_id, name, location, digital_address, region, district, town, landmark, status)
select
  ('10000000-0000-4000-a000-' || lpad(row_number() over (order by key)::text, 12, '0'))::uuid,
  ('00000000-0000-4000-a000-' || lpad(owner_n::text, 12, '0'))::uuid,
  name,
  extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography,
  gps, region, district, town, landmark, 'approved'
from seed_props;

-- ---------------------------------------------------------------------------
-- Listings (units)
-- ---------------------------------------------------------------------------
create temporary table seed_units (
  prop text, type public.property_type, bedrooms int, baths int, rent numeric, advance int, deposit numeric,
  amenities text[], description text, featured boolean
);

insert into seed_units values
  ('sp1', 'chamber_hall_sc', null, 1, 1300, 12, null, '{water_pipe,meter_prepaid_own,private_bath,private_toilet,private_kitchen,walled_gated,tiled,pop_ceiling}',
   'Newly built chamber and hall self-contained in a quiet walled compound. Own prepaid meter, steady water, tiled throughout.', true),
  ('sp1', 'single_room_sc', null, 1, 800, 12, null, '{water_pipe,meter_prepaid_own,private_bath,private_toilet,walled_gated,tiled}',
   'Single room self-contained with porch. Five minutes walk to the Spintex main road and trotro stop.', false),
  ('sp2', 'apartment', 2, 2, 3800, 12, 3800, '{water_polytank,meter_prepaid_own,private_bath,private_toilet,private_kitchen,parking,walled_gated,security,tiled,pop_ceiling,wardrobe}',
   'Spacious 2-bedroom apartment, master en-suite, fitted kitchen, parking for one car and a night watchman.', false),
  ('sp3', 'single_room', null, 0, 450, 12, null, '{water_pipe,meter_shared,walled_gated}',
   'Clean single room in a family compound. Shared bath and toilet with two other tenants, water flows daily.', false),
  ('sp3', 'chamber_hall', null, 0, 750, 12, null, '{water_pipe,meter_shared,porch,walled_gated}',
   'Chamber and hall with porch in a calm compound. Shared washroom, well maintained by a resident caretaker.', false),
  ('sp4', 'apartment', 1, 1, 2600, 6, null, '{water_polytank,meter_prepaid_own,private_bath,private_toilet,private_kitchen,parking,walled_gated,tiled,air_conditioning}',
   'Modern 1-bedroom flat with AC in the bedroom, polytank backup and gated parking. Six months advance accepted.', true),
  ('sp5', 'chamber_hall_sc', null, 1, 1100, 12, null, '{water_pipe,water_polytank,meter_prepaid_own,private_bath,private_toilet,private_kitchen,tiled}',
   'Chamber and hall self-contained with kitchen cabinets and polytank backup, close to Baatsona Total.', false),
  ('sp6', 'house', 3, 3, 7500, 12, 7500, '{water_pipe,water_polytank,meter_prepaid_own,backup_power,private_bath,private_toilet,private_kitchen,parking,walled_gated,security,tiled,pop_ceiling,wardrobe,air_conditioning}',
   'Detached 3-bedroom house in Sakumono with boys quarters, garden, standby generator and space for three cars.', false),
  ('ac1', 'apartment', 2, 2, 5200, 12, 5200, '{water_pipe,water_polytank,meter_prepaid_own,backup_power,private_bath,private_toilet,private_kitchen,parking,walled_gated,security,tiled,pop_ceiling,wardrobe,air_conditioning}',
   'Bright 2-bedroom apartment in East Legon off Lagos Avenue. Both rooms en-suite, backup generator, secure parking.', true),
  ('ac2', 'single_room', null, 0, 380, 12, null, '{water_pipe,meter_shared}',
   'Affordable single room close to Madina market and the main trotro station. Shared washroom, quiet tenants.', false),
  ('ac2', 'chamber_hall', null, 0, 650, 12, null, '{water_pipe,meter_shared,porch}',
   'Chamber and hall in Madina with a small porch. Shared bath and toilet, ideal for a young couple.', false),
  ('ac3', 'chamber_hall_sc', null, 1, 1200, 12, null, '{water_pipe,water_polytank,meter_prepaid_own,private_bath,private_toilet,private_kitchen,walled_gated,tiled,pop_ceiling}',
   'Self-contained chamber and hall in Adenta with POP ceiling, own meter and polytank. Gated compound.', false),
  ('ac4', 'apartment', 1, 1, 4500, 12, null, '{water_pipe,meter_prepaid_own,private_bath,private_toilet,private_kitchen,walled_gated,security,tiled,air_conditioning,furnished}',
   'Furnished 1-bedroom in Osu, two streets from Oxford Street. AC, fitted kitchen, 24-hour security.', false),
  ('ac5', 'single_room_sc', null, 1, 700, 12, null, '{water_pipe,meter_prepaid_own,private_bath,private_toilet,tiled}',
   'Single room self-contained in Dansoman with own meter. Close to the roundabout and Dansoman market.', false),
  ('ac6', 'apartment', 3, 2, 6000, 12, 6000, '{water_pipe,water_polytank,meter_prepaid_own,private_bath,private_toilet,private_kitchen,parking,walled_gated,security,tiled,wardrobe}',
   'Family 3-bedroom apartment in Achimota near the mall. Wardrobes in every room and a big compound for children.', false),
  ('ac7', 'chamber_hall_sc', null, 1, 1000, 12, null, '{water_pipe,meter_prepaid_own,private_bath,private_toilet,private_kitchen,walled_gated,tarred_road}',
   'Chamber and hall self-contained in Tema Community 25. Tarred road to the house, easy access to the motorway.', false),
  ('ku1', 'apartment', 2, 2, 3200, 12, null, '{water_pipe,water_polytank,meter_prepaid_own,private_bath,private_toilet,private_kitchen,parking,walled_gated,tiled,pop_ceiling}',
   'Neat 2-bedroom apartment at Ahodwo with POP ceiling, polytank backup and parking. Calm, well lit street.', true),
  ('ku2', 'single_room_sc', null, 1, 550, 12, null, '{water_borehole,meter_prepaid_own,private_bath,private_toilet,tiled,wardrobe}',
   'Single room self-contained five minutes from KNUST gate. Borehole water, own meter, wardrobe included.', false),
  ('ku2', 'single_room', null, 0, 300, 12, null, '{water_borehole,meter_shared}',
   'Budget single room near KNUST. Shared washroom, borehole water that never stops, good for students.', false),
  ('ku3', 'chamber_hall', null, 0, 600, 12, null, '{water_pipe,meter_shared,porch}',
   'Chamber and hall in Bantama family house. Shared bath and toilet, short walk to Komfo Anokye hospital.', false),
  ('ku4', 'chamber_hall_sc', null, 1, 900, 12, null, '{water_pipe,meter_prepaid_own,private_bath,private_toilet,private_kitchen,walled_gated,tiled}',
   'Self-contained chamber and hall at Asokwa with own kitchen and prepaid meter. Near the interchange.', false),
  ('ta1', 'single_room_sc', null, 1, 400, 12, null, '{water_borehole,meter_prepaid_own,private_bath,private_toilet,walled_gated,ceiling_fan}',
   'Single room self-contained in Kalpohin with ceiling fan and borehole water. Walled compound near the mosque.', false),
  ('ta2', 'apartment', 2, 1, 1800, 12, null, '{water_pipe,water_borehole,meter_prepaid_own,private_bath,private_toilet,private_kitchen,parking,walled_gated,ceiling_fan}',
   '2-bedroom apartment in Vittin with borehole backup, fans in every room and parking for a motorbike or car.', false),
  ('wt1', 'apartment', 2, 2, 3000, 12, null, '{water_pipe,water_polytank,meter_prepaid_own,private_bath,private_toilet,private_kitchen,parking,walled_gated,security,tiled}',
   'Quiet 2-bedroom apartment at Anaji Estates with polytank backup and a gated car park.', false),
  ('wt2', 'chamber_hall_sc', null, 1, 1000, 12, null, '{water_pipe,meter_prepaid_own,private_bath,private_toilet,private_kitchen,tiled}',
   'Chamber and hall self-contained off Beach Road. Sea breeze, own meter, short walk to Market Circle.', false),
  ('cc1', 'single_room_sc', null, 1, 500, 12, null, '{water_pipe,water_polytank,meter_prepaid_own,private_bath,private_toilet,wardrobe}',
   'Single room self-contained at Amamoma, walking distance to UCC. Wardrobe, polytank backup, own meter.', false),
  ('cc2', 'chamber_hall', null, 0, 550, 12, null, '{water_pipe,meter_shared,porch}',
   'Chamber and hall near Abura junction. Shared washroom, friendly compound, easy taxi access to town.', false),
  ('ho1', 'apartment', 1, 1, 1500, 12, null, '{water_pipe,meter_prepaid_own,private_bath,private_toilet,private_kitchen,walled_gated,tiled,pop_ceiling}',
   '1-bedroom apartment at Bankoe near the stadium. Tiled, POP ceiling, own meter, calm neighbourhood.', false);

insert into public.listings (
  id, property_id, owner_id, type, bedrooms, bathrooms, rent_ghs, advance_months, deposit_ghs,
  amenities, description, status, published_at, expires_at, featured_until,
  location, region, town
)
select
  ('20000000-0000-4000-a000-' || lpad(row_number() over (order by u.prop, u.rent)::text, 12, '0'))::uuid,
  p.id, p.owner_id, u.type, u.bedrooms, u.baths, u.rent, u.advance, u.deposit,
  u.amenities, u.description, 'active',
  now() - make_interval(days => (row_number() over (order by u.prop, u.rent))::int % 20),
  now() + interval '30 days',
  case when u.featured then now() + interval '14 days' end,
  p.location, p.region, p.town -- overwritten by the sync trigger; required for NOT NULL
from seed_units u
join seed_props sp on sp.key = u.prop
join public.properties p on p.name = sp.name;

-- Placeholder photos for development (any URL starting with http is used as-is by the apps).
insert into public.listing_photos (listing_id, path, width, height, position)
select l.id,
       'https://picsum.photos/seed/' || substr(l.id::text, 25) || '-' || g || '/1200/900',
       1200, 900, g - 1
from public.listings l
cross join generate_series(1, 5) as g;

-- One pending verification for the admin queue.
-- A biometric check waiting because no identity provider is connected locally.
insert into public.landlord_verifications (
  user_id, kind, legal_name, ghana_card_last4, ghana_card_hash, method, match_result, consent_at
) values (
  '00000000-0000-4000-a000-000000000011', 'landlord', 'Adjoa Frimpong', '4471',
  encode(extensions.digest('seed-GHA-000000000-0', 'sha256'), 'hex'),
  'nia_biometric', 'unavailable', now() - interval '1 day'
);

-- Tenant has a saved search and a favourite to make the app feel lived-in.
insert into public.saved_searches (user_id, name, center, radius_m, types, max_rent)
values ('00000000-0000-4000-a000-000000000010', 'Near work, Spintex',
        extensions.st_setsrid(extensions.st_makepoint(-0.1281, 5.6351), 4326)::extensions.geography,
        3000, '{chamber_hall_sc,single_room_sc}', 1500);

insert into public.favorites (user_id, listing_id)
select '00000000-0000-4000-a000-000000000010', id from public.listings where town = 'Spintex' limit 2;
