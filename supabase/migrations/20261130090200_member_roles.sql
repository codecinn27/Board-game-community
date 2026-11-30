-- Spec 0016: the member list, admin roles, and super admin protection.

-- 50 members per call, with emails, for the super admin only (AC-11). `total`
-- counts every match. The search is plain text: `%` and `_` mean themselves.
create function public.list_members(search text, page_offset int)
returns table (
  id uuid,
  display_name text,
  email text,
  role public.member_role,
  status public.member_status,
  created_at timestamptz,
  total bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  needle text := lower(btrim(coalesce(search, '')));
begin
  if not (select private.is_super_admin()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select p.id, p.display_name, u.email::text, p.role, p.status, p.created_at,
           count(*) over ()
    from public.profiles p
    join auth.users u on u.id = p.id
    where needle = ''
      or strpos(lower(p.display_name), needle) > 0
      or strpos(lower(coalesce(u.email, '')), needle) > 0
    order by p.display_name, p.id
    limit 50
    offset greatest(coalesce(page_offset, 0), 0);
end;
$$;

-- Makes a member an admin, or removes that (AC-12). The super admin role can
-- be neither given nor taken here (AC-1).
create function public.set_member_role(target uuid, new_role public.member_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_role public.member_role;
  old_status public.member_status;
begin
  if not (select private.is_super_admin())
    or target is null
    or target = (select auth.uid())
    or new_role is null
    or new_role not in ('member', 'admin')
  then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select p.role, p.status into old_role, old_status
  from public.profiles p where p.id = target for update;
  if not found then
    raise exception 'no such member' using errcode = 'P0002';
  end if;
  if old_role = 'super_admin' then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if new_role = 'admin' and old_status = 'disabled' then
    raise exception 'a disabled account cannot be an admin' using errcode = '22023';
  end if;

  update public.profiles set role = new_role where id = target;
end;
$$;

revoke all on function public.list_members(text, int) from public, anon;
revoke all on function public.set_member_role(uuid, public.member_role) from public, anon;
grant execute on function public.list_members(text, int) to authenticated;
grant execute on function public.set_member_role(uuid, public.member_role) to authenticated;

-- As before, but an admin cannot disable the super admin (AC-13).
create or replace function public.admin_set_member_status(target uuid, new_status public.member_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_admin()) or target is null or target = (select auth.uid()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.profiles p where p.id = target and p.role = 'super_admin'
  ) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if new_status is null then
    raise exception 'status is required' using errcode = '22023';
  end if;

  update public.profiles set status = new_status where id = target;
  if not found then
    raise exception 'no such member' using errcode = 'P0002';
  end if;
end;
$$;
