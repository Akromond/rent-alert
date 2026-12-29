-- Rent Alert: languages, notification outbox, saved-place watch, expiry reminders,
-- payment completion, push tokens and admin helpers.

-- ---------------------------------------------------------------------------
-- Language: English, Twi, Ga, Fante, Ewe. Drives push notification copy and voice.
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column preferred_language text not null default 'en'
    check (preferred_language in ('en', 'tw', 'ga', 'fat', 'ee'));
grant update (preferred_language) on public.profiles to authenticated;

alter table public.listings add column expiry_reminded_at timestamptz;

-- ---------------------------------------------------------------------------
-- Notification outbox. Triggers write here; the push-dispatch Edge Function sends
-- each row once through the Expo push service in the recipient's language.
-- ---------------------------------------------------------------------------
create table public.notification_outbox (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  kind        text not null,
  data        jsonb not null default '{}',
  created_at  timestamptz not null default now(),
  sent_at     timestamptz,
  attempts    smallint not null default 0,
  last_error  text
);
create index notification_outbox_pending_idx on public.notification_outbox (created_at) where sent_at is null;
create index notification_outbox_user_idx on public.notification_outbox (user_id, kind, created_at desc);
alter table public.notification_outbox enable row level security;
revoke all on public.notification_outbox from anon, authenticated;

create or replace function public.enqueue_notification(p_user uuid, p_kind text, p_data jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.notification_outbox (user_id, kind, data)
  select p_user, p_kind, coalesce(p_data, '{}'::jsonb)
   where p_user is not null
     and exists (select 1 from public.profiles where id = p_user and banned_at is null);
$$;

-- New chat message: tell the other person.
create or replace function public.messages_notify()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  c public.conversations;
  sender_name text;
begin
  select * into c from public.conversations where id = new.conversation_id;
  select full_name into sender_name from public.profiles where id = new.sender_id;
  perform public.enqueue_notification(
    case when new.sender_id = c.tenant_id then c.landlord_id else c.tenant_id end,
    'message',
    jsonb_build_object(
      'conversation_id', c.id, 'listing_id', c.listing_id,
      'sender_name', coalesce(sender_name, ''), 'preview', left(new.body, 120)
    )
  );
  return null;
end $$;

create trigger messages_notify after insert on public.messages
  for each row execute function public.messages_notify();

-- Viewing requests and answers.
create or replace function public.viewings_notify()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  payload jsonb := jsonb_build_object(
    'viewing_id', new.id, 'listing_id', new.listing_id, 'proposed_for', new.proposed_for
  );
begin
  if tg_op = 'INSERT' then
    perform public.enqueue_notification(new.landlord_id, 'viewing_requested', payload);
  elsif new.status is distinct from old.status then
    if new.status in ('confirmed', 'declined') then
      perform public.enqueue_notification(new.tenant_id, 'viewing_' || new.status::text, payload);
    elsif new.status = 'cancelled' then
      perform public.enqueue_notification(new.landlord_id, 'viewing_cancelled', payload);
    end if;
  elsif new.proposed_for is distinct from old.proposed_for then
    perform public.enqueue_notification(new.landlord_id, 'viewing_rescheduled', payload);
  end if;
  return null;
end $$;

create trigger viewings_notify after insert or update on public.viewings
  for each row execute function public.viewings_notify();

-- Ghana Card review outcome.
create or replace function public.verifications_notify()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status is distinct from old.status and new.status in ('approved', 'rejected') then
    perform public.enqueue_notification(
      new.user_id, 'verification_' || new.status::text,
      jsonb_build_object('notes', new.review_notes)
    );
  end if;
  return null;
end $$;

create trigger verifications_notify after update on public.landlord_verifications
  for each row execute function public.verifications_notify();

-- Listing changes: moderation outcomes for the owner, saved-search matches for tenants,
-- and rent changes or "no longer available" for everyone who saved the place.
create or replace function public.listings_notify()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  summary jsonb := jsonb_build_object(
    'listing_id', new.id, 'rent_ghs', new.rent_ghs, 'type', new.type,
    'bedrooms', new.bedrooms, 'town', new.town
  );
  m record;
begin
  if new.status is distinct from old.status then
    if old.status = 'pending' and new.status = 'active' then
      perform public.enqueue_notification(new.owner_id, 'listing_approved', summary);
    elsif old.status = 'pending' and new.status = 'draft' then
      perform public.enqueue_notification(new.owner_id, 'listing_rejected',
        summary || jsonb_build_object('notes', new.review_notes));
    elsif old.status = 'active' and new.status = 'pending' then
      perform public.enqueue_notification(new.owner_id, 'listing_hidden', summary);
    elsif old.status = 'active' and new.status = 'expired' then
      perform public.enqueue_notification(new.owner_id, 'listing_expired', summary);
    end if;
  end if;

  -- At most 10 saved-search alerts per person per day, however many units go live at once.
  if new.status = 'active' and old.status is distinct from 'active' then
    for m in select * from public.saved_search_matches(new.id) loop
      if (select count(*) from public.notification_outbox o
           where o.user_id = m.user_id and o.kind = 'saved_search_match'
             and o.created_at > now() - interval '24 hours') < 10 then
        perform public.enqueue_notification(m.user_id, 'saved_search_match',
          summary || jsonb_build_object('search_name', m.name));
        update public.saved_searches set last_notified_at = now() where id = m.search_id;
      end if;
    end loop;
  end if;

  if old.status = 'active' and new.status = 'active' and new.rent_ghs <> old.rent_ghs then
    insert into public.notification_outbox (user_id, kind, data)
    select f.user_id, 'favorite_price_changed', summary || jsonb_build_object('old_rent_ghs', old.rent_ghs)
      from public.favorites f
      join public.profiles p on p.id = f.user_id and p.banned_at is null
     where f.listing_id = new.id;
  elsif old.status = 'active' and new.status in ('rented', 'expired', 'removed') then
    insert into public.notification_outbox (user_id, kind, data)
    select f.user_id, 'favorite_unavailable', summary || jsonb_build_object('status', new.status)
      from public.favorites f
      join public.profiles p on p.id = f.user_id and p.banned_at is null
     where f.listing_id = new.id;
  end if;
  return null;
end $$;

create trigger listings_notify after update on public.listings
  for each row execute function public.listings_notify();

-- Five days before a listing expires, remind the landlord once (again after each renewal).
create or replace function public.queue_expiry_reminders()
returns integer language sql security definer set search_path = '' as $$
  with due as (
    update public.listings
       set expiry_reminded_at = now()
     where status = 'active'
       and expires_at between now() and now() + interval '5 days'
       and (expiry_reminded_at is null or expiry_reminded_at < expires_at - interval '6 days')
    returning id, owner_id, rent_ghs, type, bedrooms, town, expires_at
  ),
  queued as (
    insert into public.notification_outbox (user_id, kind, data)
    select owner_id, 'listing_expiring', jsonb_build_object(
             'listing_id', id, 'rent_ghs', rent_ghs, 'type', type, 'bedrooms', bedrooms,
             'town', town, 'expires_at', expires_at)
      from due
    returning 1
  )
  select count(*)::integer from queued;
$$;

-- ---------------------------------------------------------------------------
-- Push tokens: a device belongs to whoever signed in on it last.
-- ---------------------------------------------------------------------------
create or replace function public.register_push_token(p_token text, p_platform text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not signed in' using errcode = '42501'; end if;
  if p_platform not in ('ios', 'android') then raise exception 'Unknown platform' using errcode = '22023'; end if;
  insert into public.push_tokens (token, user_id, platform, updated_at)
  values (p_token, auth.uid(), p_platform, now())
  on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();
end $$;

-- ---------------------------------------------------------------------------
-- Payments: called only by the paystack-webhook Edge Function (service role).
-- Idempotent, and the paid amount must match what we asked for.
-- ---------------------------------------------------------------------------
create or replace function public.complete_payment(
  p_reference text, p_success boolean, p_amount_minor bigint, p_raw jsonb
)
returns text language plpgsql security definer set search_path = '' as $$
declare
  pay public.payments;
begin
  select * into pay from public.payments where paystack_reference = p_reference for update;
  if not found then return 'unknown'; end if;
  if pay.status <> 'pending' then return pay.status::text; end if;

  if not p_success or p_amount_minor is distinct from (pay.amount_ghs * 100)::bigint then
    update public.payments set status = 'failed', raw = p_raw where id = pay.id;
    return 'failed';
  end if;

  update public.payments set status = 'success', raw = p_raw, paid_at = now() where id = pay.id;
  if pay.kind = 'boost' then
    update public.listings
       set featured_until = greatest(coalesce(featured_until, now()), now()) + make_interval(days => pay.days)
     where id = pay.listing_id;
  else
    update public.profiles
       set premium_until = greatest(coalesce(premium_until, now()), now()) + make_interval(days => pay.days)
     where id = pay.user_id;
  end if;
  perform public.enqueue_notification(pay.user_id, 'payment_success',
    jsonb_build_object('kind', pay.kind, 'days', pay.days, 'listing_id', pay.listing_id));
  return 'success';
end $$;

-- ---------------------------------------------------------------------------
-- Admin helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_listing_cap(p_user_id uuid, p_cap integer)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_admin();
  update public.profiles set listing_cap = greatest(p_cap, 0) where id = p_user_id;
  if not found then raise exception 'User not found' using errcode = 'P0002'; end if;
end $$;

create or replace function public.admin_stats()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.assert_admin();
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'verified_landlords', (select count(*) from public.profiles where is_verified_landlord),
    'active_listings', (select count(*) from public.listings where status = 'active'),
    'pending_verifications', (select count(*) from public.landlord_verifications where status = 'pending'),
    'pending_listings', (select count(*) from public.listings where status = 'pending'),
    'pending_properties', (select count(*) from public.properties where status = 'pending'),
    'open_reports', (select count(*) from public.reports where status = 'open'),
    'alerts_7d', (select count(*) from public.alert_events where fired_at > now() - interval '7 days'),
    'leads_7d', (select count(*) from public.listing_leads where created_at > now() - interval '7 days')
  );
end $$;

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------
revoke execute on function public.enqueue_notification(uuid, text, jsonb) from public, anon, authenticated;
revoke execute on function public.queue_expiry_reminders() from public, anon, authenticated;
revoke execute on function public.complete_payment(text, boolean, bigint, jsonb) from public, anon, authenticated;
revoke execute on function public.register_push_token(text, text) from public, anon;
grant execute on function public.register_push_token(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Spoken audio cache for Twi, Ga, Fante and Ewe (written by the speak Edge Function).
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('voice-cache', 'voice-cache', true, 2097152, array['audio/mpeg', 'audio/wav', 'audio/ogg'])
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Schedules. push-dispatch runs every minute when there is something to send and the
-- project URL + service key are stored in Vault (see supabase/README.md).
-- ---------------------------------------------------------------------------
create extension if not exists pg_net;

select cron.schedule('expiry-reminders', '0 8 * * *', $$select public.queue_expiry_reminders()$$);
select cron.schedule('push-dispatch', '* * * * *', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/push-dispatch',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key')
    ),
    body := '{}'::jsonb
  )
  where exists (select 1 from public.notification_outbox where sent_at is null)
    and exists (select 1 from vault.decrypted_secrets where name = 'project_url');
$$);
