-- Rent Alert: admin moderation helpers and identity-document retention.

-- Take a listing off Rent Alert (agent, scam, abuse). The owner is told why.
create or replace function public.admin_remove_listing(p_id uuid, p_notes text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_admin();
  update public.listings set status = 'removed', review_notes = p_notes where id = p_id;
  if not found then raise exception 'Listing not found' using errcode = 'P0002'; end if;
  perform public.enqueue_notification(
    (select owner_id from public.listings where id = p_id), 'listing_rejected',
    jsonb_build_object('listing_id', p_id, 'notes', p_notes)
  );
end $$;

-- Identity documents are deleted 90 days after the review decision (privacy notice).
-- The purge-docs Edge Function removes the files, then calls this to record it.
alter table public.landlord_verifications add column documents_purged_at timestamptz;

create or replace function public.verification_docs_due()
returns table (id uuid, paths text[])
language sql stable security definer set search_path = '' as $$
  select v.id, array[v.card_front_path, v.card_back_path, v.selfie_path]
    from public.landlord_verifications v
   where v.status in ('approved', 'rejected')
     and v.reviewed_at < now() - interval '90 days'
     and v.documents_purged_at is null
   limit 200;
$$;

create or replace function public.mark_docs_purged(p_ids uuid[])
returns void language sql security definer set search_path = '' as $$
  update public.landlord_verifications set documents_purged_at = now() where id = any (p_ids);
$$;

revoke execute on function public.verification_docs_due() from public, anon, authenticated;
revoke execute on function public.mark_docs_purged(uuid[]) from public, anon, authenticated;

select cron.schedule('purge-verification-docs', '30 2 * * *', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/purge-docs',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key')
    ),
    body := '{}'::jsonb
  )
  where exists (select 1 from vault.decrypted_secrets where name = 'project_url');
$$);
