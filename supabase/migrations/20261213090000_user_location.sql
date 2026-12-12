-- User location (spec 0019): where a member lives, as a Malaysian state or
-- federal territory (country MY) or just a two letter country elsewhere.
-- Both columns stay empty until the member picks; the app asks at sign in and
-- on member pages. Only signed in members may read them.

alter table public.profiles
  add column location_country text,
  add column location_state text;

alter table public.profiles
  add constraint profiles_location_country_format
    check (location_country ~ '^[A-Z]{2}$'),
  add constraint profiles_location_state_key
    check (
      location_state in (
        'johor', 'kedah', 'kelantan', 'melaka', 'negeri-sembilan', 'pahang',
        'penang', 'perak', 'perlis', 'sabah', 'sarawak', 'selangor',
        'terengganu', 'kuala-lumpur', 'labuan', 'putrajaya'
      )
    ),
  -- Both empty; or Malaysia with a state; or another country with no state.
  add constraint profiles_location_shape
    check (
      (location_country is null and location_state is null)
      or (coalesce(location_country = 'MY', false) and location_state is not null)
      or (coalesce(location_country <> 'MY', false) and location_state is null)
    );

-- Visitors never read a location. Members read them (the owner lists) and
-- write only their own, through the existing row policy.
grant select (location_country, location_state)
  on public.profiles to authenticated;
grant update (location_country, location_state)
  on public.profiles to authenticated;

-- A new account takes a location from the sign up metadata only when it is a
-- valid shape. Anything else (a Google account, a direct API call) leaves both
-- empty. It never raises, so sign up never fails because of a location.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  chosen text := btrim(coalesce(new.raw_user_meta_data ->> 'username', ''));
  loc_country text := btrim(coalesce(new.raw_user_meta_data ->> 'location_country', ''));
  loc_state text := btrim(coalesce(new.raw_user_meta_data ->> 'location_state', ''));
begin
  if chosen !~ '^[A-Za-z0-9_-]{3,20}$' then
    chosen := 'member_' || left(replace(new.id::text, '-', ''), 12);
  end if;

  if loc_country = 'MY'
     and loc_state in (
       'johor', 'kedah', 'kelantan', 'melaka', 'negeri-sembilan', 'pahang',
       'penang', 'perak', 'perlis', 'sabah', 'sarawak', 'selangor',
       'terengganu', 'kuala-lumpur', 'labuan', 'putrajaya'
     ) then
    null;
  elsif loc_country ~ '^[A-Z]{2}$' and loc_country <> 'MY' and loc_state = '' then
    null;
  else
    loc_country := '';
    loc_state := '';
  end if;

  insert into public.profiles (id, display_name, username, location_country, location_state)
  values (
    new.id,
    left(
      coalesce(
        nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
        chosen
      ),
      40
    ),
    chosen,
    nullif(loc_country, ''),
    nullif(loc_state, '')
  );
  return new;
end;
$$;

revoke all on function private.handle_new_user() from public;
