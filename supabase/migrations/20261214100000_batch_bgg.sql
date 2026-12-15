-- Migration: the batch add and batch update functions save games.bgg_id and
-- games.bgg_rank. Needs 20261214090000_games_bgg_columns.sql.
-- The new batch_add_game parameters have defaults, so the app deployed before
-- this migration keeps working.

drop function public.batch_add_game(
  uuid, text, text, text, text, text, smallint, smallint, smallint, smallint,
  text[], text[], text[], text, text, boolean
);
drop function private.batch_existing(bigint, uuid, text, text, boolean, text[]);

-- An existing game: add the owner, fill an empty cover, fill empty BGG numbers.
create function private.batch_existing(
  p_game_id bigint,
  p_member_id uuid,
  p_cover_path text,
  p_cover_tint text,
  p_dry_run boolean,
  p_unknown text[],
  p_bgg_id integer,
  p_bgg_rank integer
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
  v_bgg_id integer;
  v_bgg_rank integer;
  v_bgg_kept boolean;
  v_bgg_changed text[] := '{}';
  v_bgg_before jsonb := '{}'::jsonb;
  v_bgg_after jsonb := '{}'::jsonb;
begin
  -- BGG numbers only fill empty columns. A game linked to another id keeps both.
  -- A fill is not a content change, so the game stays reviewed.
  if p_dry_run then
    select * into g from public.games where id = p_game_id;
  else
    select * into g from public.games where id = p_game_id for update;
  end if;
  v_bgg_kept := p_bgg_id is not null and g.bgg_id is not null and g.bgg_id <> p_bgg_id;
  v_bgg_id := coalesce(g.bgg_id, p_bgg_id);
  v_bgg_rank := case when v_bgg_kept then g.bgg_rank else coalesce(g.bgg_rank, p_bgg_rank) end;
  if g.bgg_id is distinct from v_bgg_id then
    v_bgg_changed := array_append(v_bgg_changed, 'bgg_id');
    v_bgg_before := v_bgg_before || jsonb_build_object('bgg_id', g.bgg_id);
    v_bgg_after := v_bgg_after || jsonb_build_object('bgg_id', v_bgg_id);
  end if;
  if g.bgg_rank is distinct from v_bgg_rank then
    v_bgg_changed := array_append(v_bgg_changed, 'bgg_rank');
    v_bgg_before := v_bgg_before || jsonb_build_object('bgg_rank', g.bgg_rank);
    v_bgg_after := v_bgg_after || jsonb_build_object('bgg_rank', v_bgg_rank);
  end if;

  if p_dry_run then
    select * into g from public.games where id = p_game_id;
    return jsonb_build_object(
      'status', v_status,
      'game_id', p_game_id,
      'cover_filled', p_cover_path is not null and g.cover_path is null,
      'bgg_filled', cardinality(v_bgg_changed) > 0,
      'bgg_id_kept', v_bgg_kept,
      'unknown_categories', to_jsonb(p_unknown)
    );
  end if;

  if p_member_id is not null then
    insert into public.game_owners (game_id, member_id)
    values (p_game_id, p_member_id)
    on conflict do nothing;
  end if;

  if cardinality(v_bgg_changed) > 0 then
    update public.games set bgg_id = v_bgg_id, bgg_rank = v_bgg_rank
      where id = p_game_id;
    insert into public.game_edits (game_id, game_name, edited_by, changed, before, after)
    values (p_game_id, g.name, null, v_bgg_changed, v_bgg_before, v_bgg_after);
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
    'bgg_filled', cardinality(v_bgg_changed) > 0,
    'bgg_id_kept', v_bgg_kept,
    'unknown_categories', to_jsonb(p_unknown)
  );
end;
$$;

revoke all on function private.batch_existing(
  bigint, uuid, text, text, boolean, text[], integer, integer
) from public;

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
  p_dry_run boolean,
  p_bgg_id integer default null,
  p_bgg_rank integer default null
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

  -- 0. A game already holds this BGG id: it is that game, whatever its name.
  if p_bgg_id is not null then
    select id into v_id from public.games where bgg_id = p_bgg_id;
    if found then
      return private.batch_existing(v_id, p_member_id, p_cover_path, p_cover_tint, p_dry_run, v_unknown, p_bgg_id, p_bgg_rank);
    end if;
  end if;

  -- 1. The name exists: the Chinese name of the batch is ignored.
  select id into v_id from public.games where name_normalized = v_norm;
  if found then
    return private.batch_existing(v_id, p_member_id, p_cover_path, p_cover_tint, p_dry_run, v_unknown, p_bgg_id, p_bgg_rank);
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
      cover_path, cover_tint, source_kind, added_via, added_by, bgg_id, bgg_rank
    )
    values (
      v_name, v_name_zh,
      nullif(btrim(coalesce(p_description, '')), ''),
      nullif(btrim(coalesce(p_description_zh, '')), ''),
      p_players_min, p_players_max, p_play_time_min, p_play_time_max,
      p_cover_path, p_cover_tint, 'manual', 'batch', p_member_id, p_bgg_id, p_bgg_rank
    )
    returning id into v_id;
  exception when unique_violation then
    get stacked diagnostics v_constraint = constraint_name;
    if v_constraint = 'games_name_normalized_key' then
      select id into v_id from public.games where name_normalized = v_norm;
      return private.batch_existing(v_id, p_member_id, p_cover_path, p_cover_tint, false, v_unknown, p_bgg_id, p_bgg_rank);
    end if;
    if v_constraint = 'games_bgg_id_key' then
      select id into v_id from public.games where bgg_id = p_bgg_id;
      return private.batch_existing(v_id, p_member_id, p_cover_path, p_cover_tint, false, v_unknown, p_bgg_id, p_bgg_rank);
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

revoke all on function public.batch_add_game(
  uuid, text, text, text, text, text, smallint, smallint, smallint, smallint,
  text[], text[], text[], text, text, boolean, integer, integer
) from public, anon, authenticated;
grant execute on function public.batch_add_game(
  uuid, text, text, text, text, text, smallint, smallint, smallint, smallint,
  text[], text[], text[], text, text, boolean, integer, integer
) to service_role;

-- Same signature, so its grants stay.
create or replace function public.batch_update_game(
  p_game_id bigint,
  p_fields jsonb,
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
  g public.games%rowtype;
  f jsonb := coalesce(p_fields, '{}'::jsonb);
  v_name text;
  v_name_zh text;
  v_description text;
  v_description_zh text;
  v_players_min smallint;
  v_players_max smallint;
  v_play_time_min smallint;
  v_play_time_max smallint;
  v_cover_path text;
  v_cover_tint text;
  v_norm text;
  v_norm_zh text;
  v_other bigint;
  v_in text[];
  v_old_feels bigint[];
  v_new_feels bigint[];
  v_old_themes bigint[];
  v_new_themes bigint[];
  v_old_mechanics bigint[];
  v_new_mechanics bigint[];
  v_old_slugs text[];
  v_new_slugs text[];
  v_unknown text[] := '{}';
  v_kept text[] := '{}';
  v_changed text[] := '{}';
  v_before jsonb := '{}'::jsonb;
  v_after jsonb := '{}'::jsonb;
  v_key text;
  v_constraint text;
  v_answer jsonb;
  v_bgg_id integer;
  v_bgg_rank integer;
  v_reset boolean;
begin
  if p_dry_run is null then
    raise exception 'p_dry_run is required' using errcode = '22023';
  end if;

  -- The row lock makes a second writer (or the Review editor) wait for this one.
  if p_dry_run then
    select * into g from public.games where id = p_game_id;
  else
    select * into g from public.games where id = p_game_id for update;
  end if;
  if not found then
    return jsonb_build_object(
      'status', 'failed', 'error', 'not_found',
      'unknown_categories', '[]'::jsonb, 'kept_groups', '[]'::jsonb);
  end if;

  -- The new values: a key that was sent sets the column, a key left out keeps it.
  v_name := case when f ? 'name' then btrim(coalesce(f->>'name', '')) else g.name end;
  v_name_zh := case when f ? 'name_zh'
    then nullif(btrim(coalesce(f->>'name_zh', '')), '') else g.name_zh end;
  v_description := case when f ? 'description'
    then nullif(btrim(coalesce(f->>'description', '')), '') else g.description end;
  v_description_zh := case when f ? 'description_zh'
    then nullif(btrim(coalesce(f->>'description_zh', '')), '') else g.description_zh end;
  v_players_min := case when f ? 'players_min'
    then (f->>'players_min')::smallint else g.players_min end;
  v_players_max := case when f ? 'players_max'
    then (f->>'players_max')::smallint else g.players_max end;
  v_play_time_min := case when f ? 'play_time_min'
    then (f->>'play_time_min')::smallint else g.play_time_min end;
  v_play_time_max := case when f ? 'play_time_max'
    then (f->>'play_time_max')::smallint else g.play_time_max end;
  v_cover_path := coalesce(p_cover_path, g.cover_path);
  v_cover_tint := case when p_cover_path is not null then p_cover_tint else g.cover_tint end;

  v_bgg_id := case when f ? 'bgg_id' then (f->>'bgg_id')::integer else g.bgg_id end;
  -- A new id without a rank drops the old id's rank.
  v_bgg_rank := case
    when f ? 'bgg_rank' then (f->>'bgg_rank')::integer
    when v_bgg_id is distinct from g.bgg_id then null
    else g.bgg_rank
  end;

  -- Same expression as the generated columns, so the lookups match the unique indexes.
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

  -- The merged order check (AC-5): a sent end is compared with the saved other end.
  if v_players_min is not null and v_players_max is not null
    and v_players_min > v_players_max
  then
    v_key := case when f ? 'players_max' then 'players_max' else 'players_min' end;
    return jsonb_build_object(
      'status', 'failed', 'error', 'invalid_fields',
      'fields', jsonb_build_object(v_key, 'playersOrder'),
      'unknown_categories', '[]'::jsonb, 'kept_groups', '[]'::jsonb);
  end if;
  if v_play_time_min is not null and v_play_time_max is not null
    and v_play_time_min > v_play_time_max
  then
    v_key := case when f ? 'play_time_max' then 'play_time_max' else 'play_time_min' end;
    return jsonb_build_object(
      'status', 'failed', 'error', 'invalid_fields',
      'fields', jsonb_build_object(v_key, 'playTimeOrder'),
      'unknown_categories', '[]'::jsonb, 'kept_groups', '[]'::jsonb);
  end if;

  -- Name clashes (AC-10): only when the normalized name really changes.
  if v_norm is distinct from g.name_normalized then
    select id into v_other from public.games
      where name_normalized = v_norm and id <> p_game_id;
    if found then
      return jsonb_build_object(
        'status', 'failed', 'error', 'name_taken', 'existing_game_id', v_other,
        'unknown_categories', '[]'::jsonb, 'kept_groups', '[]'::jsonb);
    end if;
  end if;
  if v_norm_zh is not null and v_norm_zh is distinct from g.name_zh_normalized then
    select id into v_other from public.games
      where name_zh_normalized = v_norm_zh and id <> p_game_id;
    if found then
      return jsonb_build_object(
        'status', 'failed', 'error', 'name_zh_taken', 'existing_game_id', v_other,
        'unknown_categories', '[]'::jsonb, 'kept_groups', '[]'::jsonb);
    end if;
  end if;

  if v_bgg_id is not null and v_bgg_id is distinct from g.bgg_id then
    select id into v_other from public.games where bgg_id = v_bgg_id and id <> p_game_id;
    if found then
      return jsonb_build_object(
        'status', 'failed', 'error', 'bgg_id_taken', 'existing_game_id', v_other,
        'unknown_categories', '[]'::jsonb, 'kept_groups', '[]'::jsonb);
    end if;
  end if;

  -- The saved tag ids, sorted.
  select coalesce(array_agg(x.feel_id order by x.feel_id), '{}') into v_old_feels
    from public.game_feels x where x.game_id = p_game_id;
  select coalesce(array_agg(x.theme_id order by x.theme_id), '{}') into v_old_themes
    from public.game_themes x where x.game_id = p_game_id;
  select coalesce(array_agg(x.mechanic_id order by x.mechanic_id), '{}') into v_old_mechanics
    from public.game_mechanics x where x.game_id = p_game_id;
  v_new_feels := v_old_feels;
  v_new_themes := v_old_themes;
  v_new_mechanics := v_old_mechanics;

  -- Tag groups (AC-6): a sent array replaces the group. Unknown slugs are dropped and
  -- reported; a non empty list with no known slug keeps the saved group.
  if jsonb_typeof(f->'feels') = 'array' then
    select coalesce(array_agg(distinct e.value), '{}') into v_in
      from jsonb_array_elements_text(f->'feels') as e(value);
    v_unknown := v_unknown || coalesce(
      (select array_agg('feels:' || s order by s) from unnest(v_in) s
        where not exists (select 1 from public.feels x where x.slug = s)), '{}');
    select coalesce(array_agg(x.id order by x.id), '{}') into v_new_feels
      from public.feels x where x.slug = any (v_in);
    if cardinality(v_in) > 0 and cardinality(v_new_feels) = 0 then
      v_new_feels := v_old_feels;
      v_kept := array_append(v_kept, 'feels');
    end if;
  end if;
  if jsonb_typeof(f->'themes') = 'array' then
    select coalesce(array_agg(distinct e.value), '{}') into v_in
      from jsonb_array_elements_text(f->'themes') as e(value);
    v_unknown := v_unknown || coalesce(
      (select array_agg('themes:' || s order by s) from unnest(v_in) s
        where not exists (select 1 from public.themes x where x.slug = s)), '{}');
    select coalesce(array_agg(x.id order by x.id), '{}') into v_new_themes
      from public.themes x where x.slug = any (v_in);
    if cardinality(v_in) > 0 and cardinality(v_new_themes) = 0 then
      v_new_themes := v_old_themes;
      v_kept := array_append(v_kept, 'themes');
    end if;
  end if;
  if jsonb_typeof(f->'mechanics') = 'array' then
    select coalesce(array_agg(distinct e.value), '{}') into v_in
      from jsonb_array_elements_text(f->'mechanics') as e(value);
    v_unknown := v_unknown || coalesce(
      (select array_agg('mechanics:' || s order by s) from unnest(v_in) s
        where not exists (select 1 from public.mechanics x where x.slug = s)), '{}');
    select coalesce(array_agg(x.id order by x.id), '{}') into v_new_mechanics
      from public.mechanics x where x.slug = any (v_in);
    if cardinality(v_in) > 0 and cardinality(v_new_mechanics) = 0 then
      v_new_mechanics := v_old_mechanics;
      v_kept := array_append(v_kept, 'mechanics');
    end if;
  end if;

  -- What really differs (AC-11), in the Review editor's key names and shapes.
  if g.name is distinct from v_name then
    v_changed := array_append(v_changed, 'name');
    v_before := v_before || jsonb_build_object('name', g.name);
    v_after := v_after || jsonb_build_object('name', v_name);
  end if;
  if g.name_zh is distinct from v_name_zh then
    v_changed := array_append(v_changed, 'name_zh');
    v_before := v_before || jsonb_build_object('name_zh', g.name_zh);
    v_after := v_after || jsonb_build_object('name_zh', v_name_zh);
  end if;
  if g.description is distinct from v_description then
    v_changed := array_append(v_changed, 'description');
    v_before := v_before || jsonb_build_object('description', g.description);
    v_after := v_after || jsonb_build_object('description', v_description);
  end if;
  if g.description_zh is distinct from v_description_zh then
    v_changed := array_append(v_changed, 'description_zh');
    v_before := v_before || jsonb_build_object('description_zh', g.description_zh);
    v_after := v_after || jsonb_build_object('description_zh', v_description_zh);
  end if;
  if g.players_min is distinct from v_players_min then
    v_changed := array_append(v_changed, 'players_min');
    v_before := v_before || jsonb_build_object('players_min', g.players_min);
    v_after := v_after || jsonb_build_object('players_min', v_players_min);
  end if;
  if g.players_max is distinct from v_players_max then
    v_changed := array_append(v_changed, 'players_max');
    v_before := v_before || jsonb_build_object('players_max', g.players_max);
    v_after := v_after || jsonb_build_object('players_max', v_players_max);
  end if;
  if g.play_time_min is distinct from v_play_time_min then
    v_changed := array_append(v_changed, 'play_time_min');
    v_before := v_before || jsonb_build_object('play_time_min', g.play_time_min);
    v_after := v_after || jsonb_build_object('play_time_min', v_play_time_min);
  end if;
  if g.play_time_max is distinct from v_play_time_max then
    v_changed := array_append(v_changed, 'play_time_max');
    v_before := v_before || jsonb_build_object('play_time_max', g.play_time_max);
    v_after := v_after || jsonb_build_object('play_time_max', v_play_time_max);
  end if;
  if g.bgg_id is distinct from v_bgg_id then
    v_changed := array_append(v_changed, 'bgg_id');
    v_before := v_before || jsonb_build_object('bgg_id', g.bgg_id);
    v_after := v_after || jsonb_build_object('bgg_id', v_bgg_id);
  end if;
  if g.bgg_rank is distinct from v_bgg_rank then
    v_changed := array_append(v_changed, 'bgg_rank');
    v_before := v_before || jsonb_build_object('bgg_rank', g.bgg_rank);
    v_after := v_after || jsonb_build_object('bgg_rank', v_bgg_rank);
  end if;
  -- A new cover always counts as a change, even with the same file name.
  if p_cover_path is not null then
    v_changed := array_append(v_changed, 'cover_path');
    v_before := v_before || jsonb_build_object('cover_path', g.cover_path);
    v_after := v_after || jsonb_build_object('cover_path', v_cover_path);
    if g.cover_tint is distinct from v_cover_tint then
      v_changed := array_append(v_changed, 'cover_tint');
      v_before := v_before || jsonb_build_object('cover_tint', g.cover_tint);
      v_after := v_after || jsonb_build_object('cover_tint', v_cover_tint);
    end if;
  end if;

  if v_old_feels is distinct from v_new_feels then
    select coalesce(array_agg(x.slug order by x.slug), '{}') into v_old_slugs
      from public.feels x where x.id = any (v_old_feels);
    select coalesce(array_agg(x.slug order by x.slug), '{}') into v_new_slugs
      from public.feels x where x.id = any (v_new_feels);
    v_changed := array_append(v_changed, 'feels');
    v_before := v_before || jsonb_build_object('feels', to_jsonb(v_old_slugs));
    v_after := v_after || jsonb_build_object('feels', to_jsonb(v_new_slugs));
  end if;
  if v_old_themes is distinct from v_new_themes then
    select coalesce(array_agg(x.slug order by x.slug), '{}') into v_old_slugs
      from public.themes x where x.id = any (v_old_themes);
    select coalesce(array_agg(x.slug order by x.slug), '{}') into v_new_slugs
      from public.themes x where x.id = any (v_new_themes);
    v_changed := array_append(v_changed, 'themes');
    v_before := v_before || jsonb_build_object('themes', to_jsonb(v_old_slugs));
    v_after := v_after || jsonb_build_object('themes', to_jsonb(v_new_slugs));
  end if;
  if v_old_mechanics is distinct from v_new_mechanics then
    select coalesce(array_agg(x.slug order by x.slug), '{}') into v_old_slugs
      from public.mechanics x where x.id = any (v_old_mechanics);
    select coalesce(array_agg(x.slug order by x.slug), '{}') into v_new_slugs
      from public.mechanics x where x.id = any (v_new_mechanics);
    v_changed := array_append(v_changed, 'mechanics');
    v_before := v_before || jsonb_build_object('mechanics', to_jsonb(v_old_slugs));
    v_after := v_after || jsonb_build_object('mechanics', to_jsonb(v_new_slugs));
  end if;

  -- Nothing differs: write nothing and keep the reviewed status.
  if cardinality(v_changed) = 0 then
    return jsonb_build_object(
      'status', 'unchanged', 'game_name', v_name,
      'unknown_categories', to_jsonb(v_unknown), 'kept_groups', to_jsonb(v_kept));
  end if;

  -- A changed reviewed game goes back to To review. BGG numbers alone do not.
  v_reset := exists (select 1 from unnest(v_changed) c where c not in ('bgg_id', 'bgg_rank'));
  if v_reset and g.reviewed_at is not null then
    v_changed := array_append(v_changed, 'reviewed');
    v_before := v_before || jsonb_build_object('reviewed', g.reviewed_at);
    v_after := v_after || jsonb_build_object('reviewed', null);
  end if;

  v_answer := jsonb_build_object(
    'status', 'updated', 'game_name', v_name, 'changed', to_jsonb(v_changed),
    'unknown_categories', to_jsonb(v_unknown), 'kept_groups', to_jsonb(v_kept));
  if p_cover_path is not null then
    v_answer := v_answer || jsonb_build_object('old_cover_path', g.cover_path);
  end if;

  if p_dry_run then
    return v_answer;
  end if;

  begin
    update public.games set
      name = v_name,
      name_zh = v_name_zh,
      description = v_description,
      description_zh = v_description_zh,
      players_min = v_players_min,
      players_max = v_players_max,
      play_time_min = v_play_time_min,
      play_time_max = v_play_time_max,
      cover_path = v_cover_path,
      cover_tint = v_cover_tint,
      bgg_id = v_bgg_id,
      bgg_rank = v_bgg_rank,
      reviewed_at = case when v_reset then null else reviewed_at end,
      reviewed_by = case when v_reset then null else reviewed_by end
    where id = p_game_id;

    if v_old_feels is distinct from v_new_feels then
      delete from public.game_feels
        where game_id = p_game_id and feel_id <> all (v_new_feels);
      insert into public.game_feels (game_id, feel_id)
        select p_game_id, c from unnest(v_new_feels) c
        on conflict do nothing;
    end if;
    if v_old_themes is distinct from v_new_themes then
      delete from public.game_themes
        where game_id = p_game_id and theme_id <> all (v_new_themes);
      insert into public.game_themes (game_id, theme_id)
        select p_game_id, c from unnest(v_new_themes) c
        on conflict do nothing;
    end if;
    if v_old_mechanics is distinct from v_new_mechanics then
      delete from public.game_mechanics
        where game_id = p_game_id and mechanic_id <> all (v_new_mechanics);
      insert into public.game_mechanics (game_id, mechanic_id)
        select p_game_id, c from unnest(v_new_mechanics) c
        on conflict do nothing;
    end if;

    insert into public.game_edits (game_id, game_name, edited_by, changed, before, after)
    values (p_game_id, v_name, null, v_changed, v_before, v_after);
  exception when unique_violation then
    -- The block rolls back; nothing was written (AC-10, AC-12).
    get stacked diagnostics v_constraint = constraint_name;
    if v_constraint = 'games_bgg_id_key' then
      select id into v_other from public.games where bgg_id = v_bgg_id and id <> p_game_id;
      return jsonb_build_object(
        'status', 'failed', 'error', 'bgg_id_taken', 'existing_game_id', v_other,
        'unknown_categories', to_jsonb(v_unknown), 'kept_groups', to_jsonb(v_kept));
    end if;
    if v_constraint = 'games_name_zh_normalized_key' then
      select id into v_other from public.games
        where name_zh_normalized = v_norm_zh and id <> p_game_id;
      return jsonb_build_object(
        'status', 'failed', 'error', 'name_zh_taken', 'existing_game_id', v_other,
        'unknown_categories', to_jsonb(v_unknown), 'kept_groups', to_jsonb(v_kept));
    end if;
    select id into v_other from public.games
      where name_normalized = v_norm and id <> p_game_id;
    return jsonb_build_object(
      'status', 'failed', 'error', 'name_taken', 'existing_game_id', v_other,
      'unknown_categories', to_jsonb(v_unknown), 'kept_groups', to_jsonb(v_kept));
  end;

  return v_answer;
end;
$$;
