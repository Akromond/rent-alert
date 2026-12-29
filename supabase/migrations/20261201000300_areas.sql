-- Rent Alert: area alerts (saved searches edited on a map).

-- One saved area with its centre as plain coordinates, for the edit screen.
create or replace function public.saved_search_detail(p_id uuid)
returns jsonb language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select jsonb_build_object(
    'id', s.id,
    'name', s.name,
    'latitude', case when s.center is not null then st_y(s.center::geometry) end,
    'longitude', case when s.center is not null then st_x(s.center::geometry) end,
    'radius_m', s.radius_m,
    'region', s.region,
    'types', s.types,
    'max_rent', s.max_rent,
    'max_advance', s.max_advance,
    'notify', s.notify
  )
  from public.saved_searches s
  where s.id = p_id and s.user_id = auth.uid();
$$;

-- Keep it reasonable: at most 20 areas per person.
create or replace function public.saved_searches_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.saved_searches where user_id = new.user_id) >= 20 then
    raise exception 'You can watch up to 20 areas. Remove one to add another.' using errcode = '23514';
  end if;
  return new;
end $$;

create trigger saved_searches_limit before insert on public.saved_searches
  for each row execute function public.saved_searches_limit();
