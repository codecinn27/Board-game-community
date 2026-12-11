-- Spec 0013 amendment (2026-12-12): a member adds feel, theme, and mechanics tags
-- with a new game. The link tables stay admin only over the API (spec 0014, AC-7);
-- the only member path is this private helper, limited to the member's own game
-- that nobody has reviewed yet.

create function private.link_game_tags(
  p_game_id bigint,
  p_feels text[],
  p_themes text[],
  p_mechanics text[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_feels text[] := coalesce(p_feels, '{}');
  v_themes text[] := coalesce(p_themes, '{}');
  v_mechanics text[] := coalesce(p_mechanics, '{}');
  v_unknown text[];
begin
  if (select auth.uid()) is null or not exists (
    select 1 from public.games g
    where g.id = p_game_id
      and g.added_by = (select auth.uid())
      and g.reviewed_at is null
  ) then
    raise exception 'you can only tag a game you added that is not reviewed yet'
      using errcode = '42501';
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
  if cardinality(v_unknown) > 0 then
    raise exception 'unknown tags: %', array_to_string(v_unknown, ', ')
      using errcode = '23503';
  end if;

  insert into public.game_feels (game_id, feel_id)
    select p_game_id, f.id from public.feels f where f.slug = any (v_feels)
    on conflict do nothing;
  insert into public.game_themes (game_id, theme_id)
    select p_game_id, t.id from public.themes t where t.slug = any (v_themes)
    on conflict do nothing;
  insert into public.game_mechanics (game_id, mechanic_id)
    select p_game_id, m.id from public.mechanics m where m.slug = any (v_mechanics)
    on conflict do nothing;
end;
$$;

revoke all on function private.link_game_tags(bigint, text[], text[], text[]) from public, anon;
grant execute on function private.link_game_tags(bigint, text[], text[], text[]) to authenticated;

-- The same function with three optional lists. The old six argument version is
-- dropped; the defaults let a build that still sends six arguments keep working.
drop function public.add_game(text, smallint, smallint, smallint, smallint, text);

create function public.add_game(
  p_name text,
  p_players_min smallint,
  p_players_max smallint,
  p_play_time_min smallint,
  p_play_time_max smallint,
  p_description text,
  p_feels text[] default '{}',
  p_themes text[] default '{}',
  p_mechanics text[] default '{}'
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id bigint;
begin
  if regexp_replace(lower(coalesce(p_name, '')), '[[:punct:][:space:]]', '', 'g') = '' then
    raise exception 'a game name needs a letter or number' using errcode = '22023';
  end if;
  with g as (
    insert into public.games (
      name, players_min, players_max, play_time_min, play_time_max, description, source_kind
    )
    values (
      btrim(p_name), p_players_min, p_players_max, p_play_time_min, p_play_time_max,
      p_description, 'manual'
    )
    returning id
  ),
  o as (
    insert into public.game_owners (game_id)
    select id from g
    returning game_id
  )
  select game_id into v_id from o;
  perform private.link_game_tags(v_id, p_feels, p_themes, p_mechanics);
  return v_id;
end;
$$;

revoke all on function public.add_game(text, smallint, smallint, smallint, smallint, text, text[], text[], text[]) from public, anon;
grant execute on function public.add_game(text, smallint, smallint, smallint, smallint, text, text[], text[], text[]) to authenticated;
