-- Migration 17, spec 0020: batch add games through a key protected API for n8n.
-- Adds games.added_via, the admin only game_batch_submissions table, and two
-- security definer functions that only the service role (the secret key) may run.

-- Where a game came from ------------------------------------------------------------------
create type public.game_added_via as enum ('app', 'batch');

-- Existing rows become 'app'. Members have no insert or update grant on this column.
alter table public.games
  add column added_via public.game_added_via not null default 'app';

-- Guard: same as migration 11, plus added_via. -------------------------------------------
create or replace function private.guard_game_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;
  if (select private.is_admin()) then
    return new;
  end if;
  if new.added_by is distinct from old.added_by
    or new.added_via is distinct from old.added_via
    or new.cover_path is distinct from old.cover_path
    or new.cover_tint is distinct from old.cover_tint
    or new.name_zh is distinct from old.name_zh
    or new.description_zh is distinct from old.description_zh
    or new.source_kind is distinct from old.source_kind
    or new.source_provider is distinct from old.source_provider
    or new.source_id is distinct from old.source_id
    or new.source_url is distinct from old.source_url
    or new.reviewed_at is distinct from old.reviewed_at
    or new.reviewed_by is distinct from old.reviewed_by
  then
    raise exception 'protected game columns cannot be changed' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- The email of a batch with no matching member --------------------------------------------
-- Kept only while the game waits for review (AC-14), readable only by admins.
create table public.game_batch_submissions (
  game_id bigint primary key references public.games (id) on delete cascade,
  email text not null check (char_length(email) <= 254),
  created_at timestamptz not null default now()
);

alter table public.game_batch_submissions enable row level security;

-- Written only by batch_add_game (security definer); no write policy for anyone.
revoke all on public.game_batch_submissions from anon, authenticated, service_role;
grant select on public.game_batch_submissions to authenticated;

create policy "admins read batch submissions" on public.game_batch_submissions
  for select to authenticated using ((select private.is_admin()));

-- Marking a game reviewed deletes its submission row. Security definer, because the
-- admin who reviews has no delete grant on the table.
create function private.drop_batch_submission()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.game_batch_submissions where game_id = new.id;
  return null;
end;
$$;

revoke all on function private.drop_batch_submission() from public;

create trigger drop_batch_submission_on_review
  after update of reviewed_at on public.games
  for each row
  when (old.reviewed_at is null and new.reviewed_at is not null)
  execute function private.drop_batch_submission();

-- The member for a batch, found once per request ------------------------------------------
create function public.batch_member(p_email text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id
  from auth.users u
  join public.profiles p on p.id = u.id
  where lower(u.email) = lower(btrim(coalesce(p_email, '')))
    and p.status = 'active'
  order by u.created_at, u.id
  limit 1;
$$;

-- An existing game: add the owner and fill an empty cover (AC-6, AC-7). Internal, called
-- only from batch_add_game, so it runs with that function's owner rights.
create function private.batch_existing(
  p_game_id bigint,
  p_member_id uuid,
  p_cover_path text,
  p_cover_tint text,
  p_dry_run boolean,
  p_unknown text[]
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  g public.games%rowtype;
  v_status text := case when p_member_id is null then 'exists' else 'owned_existing' end;
  v_tint text;
  v_filled boolean := false;
  v_changed text[] := array['cover_path'];
  v_before jsonb;
  v_after jsonb;
begin
  if p_dry_run then
    select * into g from public.games where id = p_game_id;
    return jsonb_build_object(
      'status', v_status,
      'game_id', p_game_id,
      'cover_filled', p_cover_path is not null and g.cover_path is null,
      'unknown_categories', to_jsonb(p_unknown)
    );
  end if;

  if p_member_id is not null then
    insert into public.game_owners (game_id, member_id)
    values (p_game_id, p_member_id)
    on conflict do nothing;
  end if;

  if p_cover_path is not null then
    -- The lock makes a second fill wait, then see the first fill's cover.
    select * into g from public.games where id = p_game_id for update;
    if found and g.cover_path is null then
      v_tint := coalesce(p_cover_tint, g.cover_tint);
      update public.games
        set cover_path = p_cover_path,
            cover_tint = v_tint,
            reviewed_at = null,
            reviewed_by = null
        where id = p_game_id and cover_path is null;
      v_filled := found;
    end if;
    if v_filled then
      v_before := jsonb_build_object('cover_path', null);
      v_after := jsonb_build_object('cover_path', p_cover_path);
      if g.cover_tint is distinct from v_tint then
        v_changed := array_append(v_changed, 'cover_tint');
        v_before := v_before || jsonb_build_object('cover_tint', g.cover_tint);
        v_after := v_after || jsonb_build_object('cover_tint', v_tint);
      end if;
      if g.reviewed_at is not null then
        v_changed := array_append(v_changed, 'reviewed');
        v_before := v_before || jsonb_build_object('reviewed', g.reviewed_at);
        v_after := v_after || jsonb_build_object('reviewed', null);
      end if;
      insert into public.game_edits (game_id, game_name, edited_by, changed, before, after)
      values (p_game_id, g.name, null, v_changed, v_before, v_after);
    end if;
  end if;

  return jsonb_build_object(
    'status', v_status,
    'game_id', p_game_id,
    'cover_filled', v_filled,
    'unknown_categories', to_jsonb(p_unknown)
  );
end;
$$;

revoke all on function private.batch_existing(bigint, uuid, text, text, boolean, text[]) from public;

-- One batch game in one transaction (AC-5 to AC-7, AC-10, AC-12) ---------------------------
-- Input is already checked by parseBatchRequest; the table constraints still hold.
-- Returns {status, game_id?, existing_game_id?, cover_filled?, error?, unknown_categories}.
create function public.batch_add_game(
  p_member_id uuid,
  p_email text,
  p_name text,
  p_name_zh text,
  p_description text,
  p_description_zh text,
  p_players_min smallint,
  p_players_max smallint,
  p_play_time_min smallint,
  p_play_time_max smallint,
  p_feels text[],
  p_themes text[],
  p_mechanics text[],
  p_cover_path text,
  p_cover_tint text,
  p_dry_run boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_name_zh text := nullif(btrim(coalesce(p_name_zh, '')), '');
  v_norm text;
  v_norm_zh text;
  v_feels text[] := coalesce(p_feels, '{}');
  v_themes text[] := coalesce(p_themes, '{}');
  v_mechanics text[] := coalesce(p_mechanics, '{}');
  v_unknown text[];
  v_id bigint;
  v_other bigint;
  v_constraint text;
begin
  if p_dry_run is null then
    raise exception 'p_dry_run is required' using errcode = '22023';
  end if;
  -- Same expression as the generated columns, so the lookup matches the unique index.
  v_norm := regexp_replace(lower(v_name), '[[:punct:][:space:]]', '', 'g');
  if v_norm = '' then
    raise exception 'a game name needs a letter or number' using errcode = '22023';
  end if;
  if v_name_zh is not null then
    v_norm_zh := regexp_replace(lower(v_name_zh), '[[:punct:][:space:]]', '', 'g');
    if v_norm_zh = '' then
      raise exception 'a game name needs a letter or number' using errcode = '22023';
    end if;
  end if;

  select coalesce(array_agg(x order by x), '{}') into v_unknown
  from (
    select 'feels:' || s as x from unnest(v_feels) s
      where not exists (select 1 from public.feels f where f.slug = s)
    union all
    select 'themes:' || s from unnest(v_themes) s
      where not exists (select 1 from public.themes t where t.slug = s)
    union all
    select 'mechanics:' || s from unnest(v_mechanics) s
      where not exists (select 1 from public.mechanics m where m.slug = s)
  ) unknown;

  -- 1. The name exists: the Chinese name of the batch is ignored.
  select id into v_id from public.games where name_normalized = v_norm;
  if found then
    return private.batch_existing(v_id, p_member_id, p_cover_path, p_cover_tint, p_dry_run, v_unknown);
  end if;

  -- 2. A new name whose Chinese name is taken.
  if v_norm_zh is not null then
    select id into v_other from public.games where name_zh_normalized = v_norm_zh;
    if found then
      return jsonb_build_object(
        'status', 'failed', 'error', 'name_zh_taken', 'existing_game_id', v_other,
        'unknown_categories', to_jsonb(v_unknown));
    end if;
  end if;

  if p_dry_run then
    return jsonb_build_object('status', 'created', 'unknown_categories', to_jsonb(v_unknown));
  end if;

  -- 3. A new game, with a race against another writer caught (4).
  begin
    insert into public.games (
      name, name_zh, description, description_zh,
      players_min, players_max, play_time_min, play_time_max,
      cover_path, cover_tint, source_kind, added_via, added_by
    )
    values (
      v_name, v_name_zh,
      nullif(btrim(coalesce(p_description, '')), ''),
      nullif(btrim(coalesce(p_description_zh, '')), ''),
      p_players_min, p_players_max, p_play_time_min, p_play_time_max,
      p_cover_path, p_cover_tint, 'manual', 'batch', p_member_id
    )
    returning id into v_id;
  exception when unique_violation then
    get stacked diagnostics v_constraint = constraint_name;
    if v_constraint = 'games_name_normalized_key' then
      select id into v_id from public.games where name_normalized = v_norm;
      return private.batch_existing(v_id, p_member_id, p_cover_path, p_cover_tint, false, v_unknown);
    end if;
    select id into v_other from public.games where name_zh_normalized = v_norm_zh;
    return jsonb_build_object(
      'status', 'failed', 'error', 'name_zh_taken', 'existing_game_id', v_other,
      'unknown_categories', to_jsonb(v_unknown));
  end;

  if p_member_id is not null then
    insert into public.game_owners (game_id, member_id) values (v_id, p_member_id);
  else
    insert into public.game_batch_submissions (game_id, email)
    values (v_id, lower(btrim(coalesce(p_email, ''))));
  end if;

  insert into public.game_feels (game_id, feel_id)
    select v_id, f.id from public.feels f where f.slug = any (v_feels);
  insert into public.game_themes (game_id, theme_id)
    select v_id, t.id from public.themes t where t.slug = any (v_themes);
  insert into public.game_mechanics (game_id, mechanic_id)
    select v_id, m.id from public.mechanics m where m.slug = any (v_mechanics);

  return jsonb_build_object(
    'status', 'created', 'game_id', v_id, 'unknown_categories', to_jsonb(v_unknown));
end;
$$;

-- Only the service role runs these. --------------------------------------------------------
revoke all on function public.batch_member(text) from public, anon, authenticated;
grant execute on function public.batch_member(text) to service_role;

revoke all on function public.batch_add_game(
  uuid, text, text, text, text, text, smallint, smallint, smallint, smallint,
  text[], text[], text[], text, text, boolean
) from public, anon, authenticated;
grant execute on function public.batch_add_game(
  uuid, text, text, text, text, text, smallint, smallint, smallint, smallint,
  text[], text[], text[], text, text, boolean
) to service_role;
