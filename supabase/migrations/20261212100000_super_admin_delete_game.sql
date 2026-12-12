-- Spec 0013 amendment (delete a game), AC-36 and AC-37.
-- Only the active super admin deletes a game, and every game delete is logged,
-- even one the super admin added. The table grant from migration 4 stays.

-- AC-36: the delete rule narrows from any active admin to the super admin --------------------
drop policy "admins delete any game" on public.games;

create policy "super admin deletes any game" on public.games
  for delete to authenticated
  using ((select private.is_super_admin()));

-- AC-37: the log trigger, as in 20261025090000_admin_tools.sql, except that the
-- "own row is not logged" skip no longer applies to delete_game. The logged old
-- row is what a game is restored from by hand, so it must never be missing.
create or replace function private.log_admin_action()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  action_name text;
  target_key text;
  owner_id uuid;
  detail jsonb;
begin
  if pg_trigger_depth() > 1 or actor is null or not (select private.is_admin()) then
    return null;
  end if;

  if tg_table_name = 'comments' then
    if not exists (select 1 from public.games g where g.id = old.game_id) then
      return null;
    end if;
    -- The comment text is not kept in the log.
    action_name := 'delete_comment';
    target_key := old.id::text;
    owner_id := old.member_id;
    detail := jsonb_build_object('old', to_jsonb(old) - 'body');
  elsif tg_table_name = 'games' and tg_op = 'DELETE' then
    action_name := 'delete_game';
    target_key := old.id::text;
    owner_id := old.added_by;
    detail := jsonb_build_object('old', to_jsonb(old));
  elsif tg_table_name = 'games' then
    action_name := 'update_game';
    target_key := new.id::text;
    owner_id := old.added_by;
    detail := jsonb_build_object('old', to_jsonb(old), 'new', to_jsonb(new));
  else
    action_name := 'set_status';
    target_key := new.id::text;
    owner_id := old.id;
    detail := jsonb_build_object('old', old.status, 'new', new.status);
  end if;

  -- An admin acting on their own row is not logged, except a game delete (AC-37).
  -- A game with no adder counts as someone else's.
  if action_name <> 'delete_game' and owner_id is not distinct from actor then
    return null;
  end if;

  insert into public.admin_actions (admin_id, action, target_table, target_id, details)
  values (
    actor,
    action_name,
    tg_table_name,
    target_key,
    detail || jsonb_build_object(
      'admin_display_name', (select p.display_name from public.profiles p where p.id = actor)
    )
  );
  return null;
end;
$$;

revoke all on function private.log_admin_action() from public;
