-- Rent Alert: Ghana Card checks by biometric verification (L.I. 2523, in force 9 June 2026).
-- Organisations may no longer verify by looking at the card or keep photocopies or images of it.
-- We now keep: the card number (encrypted, hashed, last 4), the result of a biometric match
-- against the National Identity Register (through a certified provider) and a consent record.
-- No card images. The selfie is deleted straight after the check.

alter table public.landlord_verifications
  alter column card_front_path drop not null,
  alter column card_back_path drop not null,
  alter column selfie_path drop not null,
  add column method text not null default 'nia_biometric' check (method in ('nia_biometric', 'legacy_visual')),
  add column provider text,
  add column provider_reference text,
  add column match_result text not null default 'pending' check (match_result in ('pending', 'match', 'no_match', 'error', 'unavailable')),
  add column match_score numeric(5, 2),
  add column verified_name text,
  add column consent_at timestamptz;

-- Rows made by the old photo-review flow cannot be approved any more; landlords redo them.
update public.landlord_verifications set method = 'legacy_visual' where card_front_path is not null;

grant select (method, match_result) on public.landlord_verifications to authenticated;

-- Approval now requires a biometric match. Declining is always possible.
create or replace function public.review_verification(p_id uuid, p_approve boolean, p_notes text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v public.landlord_verifications;
  granted public.user_role;
begin
  perform public.assert_admin();
  select * into v from public.landlord_verifications where id = p_id for update;
  if not found then raise exception 'Verification not found' using errcode = 'P0002'; end if;
  if p_approve and (v.method <> 'nia_biometric' or v.match_result <> 'match') then
    raise exception 'Approve only after a successful biometric match with the National Identity Register' using errcode = '42501';
  end if;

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

-- Records the provider's answer. Called only by the submit-verification Edge Function.
-- A match with the same name approves straight away; anything else waits for the team.
create or replace function public.apply_identity_result(
  p_id uuid,
  p_result text,
  p_provider text,
  p_reference text,
  p_score numeric,
  p_verified_name text,
  p_auto_approve boolean
)
returns public.review_status language plpgsql security definer set search_path = '' as $$
declare
  v public.landlord_verifications;
  granted public.user_role;
begin
  select * into v from public.landlord_verifications where id = p_id for update;
  if not found then raise exception 'Verification not found' using errcode = 'P0002'; end if;

  update public.landlord_verifications
     set match_result = p_result, provider = p_provider, provider_reference = p_reference,
         match_score = p_score, verified_name = p_verified_name
   where id = p_id;

  if p_result = 'match' and p_auto_approve then
    update public.landlord_verifications
       set status = 'approved', reviewed_at = now(), review_notes = null
     where id = p_id;
    granted := case when v.kind = 'caretaker' then 'caretaker'::public.user_role else 'landlord' end;
    update public.profiles
       set is_verified_landlord = true,
           full_name = coalesce(full_name, coalesce(p_verified_name, v.legal_name)),
           roles = case when granted = any (roles) then roles else array_append(roles, granted) end
     where id = v.user_id;
    return 'approved';
  elsif p_result = 'no_match' then
    update public.landlord_verifications
       set status = 'rejected', reviewed_at = now(),
           review_notes = 'Your selfie did not match the photo on your Ghana Card record. Try again in good light, facing the camera.'
     where id = p_id;
    return 'rejected';
  end if;
  return 'pending';
end $$;

revoke execute on function public.apply_identity_result(uuid, text, text, text, numeric, text, boolean) from public, anon, authenticated;

-- A rejected check may be tried again; only one pending or approved record per person.
create unique index landlord_verifications_one_open
  on public.landlord_verifications (user_id) where status in ('pending', 'approved');

-- Purge: skip empty paths now that most checks keep no files.
create or replace function public.verification_docs_due()
returns table (id uuid, paths text[])
language sql stable security definer set search_path = '' as $$
  select v.id, array_remove(array[v.card_front_path, v.card_back_path, v.selfie_path], null)
    from public.landlord_verifications v
   where v.documents_purged_at is null
     and (v.card_front_path is not null or v.card_back_path is not null or v.selfie_path is not null)
     and (v.method = 'legacy_visual' or v.reviewed_at < now() - interval '1 day')
   limit 200;
$$;
