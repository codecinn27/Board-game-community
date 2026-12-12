-- Batch update games (spec 0023). One function that overwrites the values the batch update
-- API sends for one existing game, in one transaction. Only the service role (the secret
-- key) may run it, like batch_add_game.

-- Input is already checked by parseBatchUpdateRequest. p_fields holds only the keys the
-- request sent (snake_case): text and numbers as JSON values or JSON null, tag groups as
-- arrays of slugs. A key that is left out keeps the saved value (AC-3).
-- Returns {status, game_name?, changed?, error?, fields?, existing_game_id?,
-- unknown_categories, kept_groups, old_cover_path?}.
create function public.batch_update_game(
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

  -- A changed reviewed game goes back to To review.
  if g.reviewed_at is not null then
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
      reviewed_at = null,
      reviewed_by = null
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

-- Only the service role runs it. ------------------------------------------------------------
revoke all on function public.batch_update_game(bigint, jsonb, text, text, boolean)
  from public, anon, authenticated;
grant execute on function public.batch_update_game(bigint, jsonb, text, text, boolean)
  to service_role;
