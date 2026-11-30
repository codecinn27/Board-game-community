-- Spec 0016: the super admin and the invite code.
-- The super admin is set only by SQL or the dashboard (AC-1):
--   update public.profiles set role = 'super_admin' where id = '<auth user id>';

-- A super admin can do everything an admin can (AC-2). Every admin policy and
-- function already asks this helper.
create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid())
      and role in ('admin', 'super_admin')
      and status = 'active'
  );
$$;

create function private.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'super_admin' and status = 'active'
  );
$$;

revoke all on function private.is_super_admin() from public;
grant execute on function private.is_super_admin() to authenticated;

-- At most one account holds the role (AC-1).
create unique index profiles_one_super_admin_idx on public.profiles (role)
  where role = 'super_admin';

-- One row of community settings. A null code means joining is open.
create table public.community_settings (
  id boolean primary key default true check (id),
  invite_code text check (
    invite_code is null
    or (
      invite_code = btrim(invite_code, E' \t\r\n')
      and char_length(invite_code) between 6 and 64
    )
  )
);

insert into public.community_settings (id, invite_code) values (true, null);

-- No policies: browsers never read it. The server reads it with the secret key,
-- and everyone else goes through the functions below.
alter table public.community_settings enable row level security;
revoke all on public.community_settings from anon, authenticated, service_role;
grant select on public.community_settings to service_role;

create function public.get_invite_code()
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  code text;
begin
  if not (select private.is_admin()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select s.invite_code into code from public.community_settings s where s.id;
  if not found then
    raise exception 'community settings are missing' using errcode = 'P0002';
  end if;
  return code;
end;
$$;

-- Null removes the code and opens joining (AC-8).
create function public.set_invite_code(new_code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  trimmed text := btrim(new_code, E' \t\r\n');
begin
  if not (select private.is_super_admin()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if trimmed is not null and char_length(trimmed) not between 6 and 64 then
    raise exception 'the code needs 6 to 64 characters' using errcode = '22023';
  end if;
  update public.community_settings set invite_code = trimmed where id;
  if not found then
    raise exception 'community settings are missing' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.get_invite_code() from public, anon;
revoke all on function public.set_invite_code(text) from public, anon;
grant execute on function public.get_invite_code() to authenticated;
grant execute on function public.set_invite_code(text) to authenticated;
