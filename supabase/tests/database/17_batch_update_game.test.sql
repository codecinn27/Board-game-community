-- pgTAP tests for migration 20261213100000 (spec 0023: batch update games).
-- Run with `supabase test db`.
begin;

delete from public.games;
delete from auth.users;
delete from public.game_edits;

select plan(27);

create schema tests;
grant usage on schema tests to public;

create function tests.act_as(uid uuid) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end;
$$;

create function tests.act_service() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
  set local role service_role;
end;
$$;

create function tests.reset() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '', true);
end;
$$;

create function tests.gid(n text) returns bigint language sql as $$
  select id from public.games where name = n;
$$;

-- Calls batch_update_game for a game by name.
create function tests.upd(
  p_name text, p_fields jsonb, p_cover text default null, p_tint text default null,
  p_dry boolean default false
) returns jsonb language sql as $$
  select public.batch_update_game(tests.gid(p_name), p_fields, p_cover, p_tint, p_dry);
$$;

grant execute on all functions in schema tests to public;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'ann@example.com', '{"username":"ann_a","full_name":"Ann"}');

insert into public.games (name, name_zh, description, players_min, players_max,
  play_time_min, play_time_max, cover_path, cover_tint, reviewed_at)
values
  ('Alpha', null, 'An old text', 2, 4, 30, 60, 'alpha.webp', '#112233', now()),
  ('Beta', '贝塔', 'Other', 2, 4, 30, 60, null, null, null),
  ('Gamma', null, 'Third', null, null, null, null, null, null, null);

select tests.act_service();

-- 1. A real change: updated, reviewed game goes back to To review (AC-11).
create temp table r1 as select tests.upd('Alpha', jsonb_build_object(
  'description_zh', '中文说明', 'play_time_min', 20, 'play_time_max', 30,
  'feels', jsonb_build_array('party-games'),
  'mechanics', jsonb_build_array('bluffing', 'set-collection'),
  'themes', jsonb_build_array())) as a;
select is((select a->>'status' from r1), 'updated', 'a real change answers updated');
select ok((select a->'changed' ? 'reviewed' and a->'changed' ? 'description_zh'
  and a->'changed' ? 'mechanics' from r1), 'changed lists the keys and reviewed');
select tests.reset();
select is((select reviewed_at from public.games where name = 'Alpha'), null,
  'the game moved back to To review');
select is((select description_zh from public.games where name = 'Alpha'), '中文说明',
  'the Chinese description was saved');
select is((select players_min from public.games where name = 'Alpha'), 2::smallint,
  'a key left out keeps the saved value');
select is((select count(*)::int from public.game_mechanics where game_id = tests.gid('Alpha')), 2,
  'the mechanics were replaced');
select is((select count(*)::int from public.game_edits
  where game_id = tests.gid('Alpha') and edited_by is null), 1,
  'one history row with no editor');
select is((select after->'mechanics' from public.game_edits where game_id = tests.gid('Alpha')),
  '["bluffing","set-collection"]'::jsonb, 'the history holds sorted slug arrays');

-- 2. The same values again: unchanged, nothing written, reviewed status kept.
update public.games set reviewed_at = now() where name = 'Alpha';
select tests.act_service();
select is((tests.upd('Alpha', jsonb_build_object(
  'description_zh', '中文说明', 'play_time_min', 20,
  'mechanics', jsonb_build_array('set-collection', 'bluffing'))))->>'status',
  'unchanged', 'the same values answer unchanged');
select tests.reset();
select ok((select reviewed_at is not null from public.games where name = 'Alpha'),
  'an unchanged game stays reviewed');
select is((select count(*)::int from public.game_edits where game_id = tests.gid('Alpha')), 1,
  'an unchanged game writes no history row');

-- 3. Clearing: null clears text, [] clears a group, null on a group keeps it.
select tests.act_service();
select tests.upd('Beta', jsonb_build_object('mechanics', jsonb_build_array('bluffing')));
select is((tests.upd('Beta', jsonb_build_object(
  'name_zh', null, 'mechanics', null)))->>'status', 'updated', 'null name_zh clears it');
select tests.reset();
select is((select name_zh from public.games where name = 'Beta'), null, 'name_zh is now null');
select is((select count(*)::int from public.game_mechanics where game_id = tests.gid('Beta')), 1,
  'a null group keeps its tags');
select tests.act_service();
select tests.upd('Beta', jsonb_build_object('mechanics', jsonb_build_array()));
select tests.reset();
select is((select count(*)::int from public.game_mechanics where game_id = tests.gid('Beta')), 0,
  'an empty list clears the group');

-- 4. Unknown slugs warn; a list with no known slug keeps the group (AC-6).
select tests.act_service();
create temp table r4 as select tests.upd('Beta', jsonb_build_object(
  'mechanics', jsonb_build_array('bluffing', 'deck-builder'))) as a;
select ok((select a->'unknown_categories' ? 'mechanics:deck-builder' from r4),
  'an unknown slug is reported');
create temp table r5 as select tests.upd('Beta', jsonb_build_object(
  'mechanics', jsonb_build_array('typo'))) as a;
select is((select a->>'status' from r5), 'unchanged', 'an all unknown list changes nothing');
select ok((select a->'kept_groups' ? 'mechanics' from r5), 'and the group is reported as kept');

-- 5. Merged order check (AC-5): Alpha has players_min 2.
select is((tests.upd('Alpha', jsonb_build_object('players_max', 1)))->'fields'->>'players_max',
  'playersOrder', 'a sent max below the saved min fails');

-- 6. Name clashes (AC-10) and a case only rename.
select is((tests.upd('Alpha', jsonb_build_object('name', 'BETA')))->>'error', 'name_taken',
  'another game name is refused');
select is((tests.upd('Alpha', jsonb_build_object('name', 'ALPHA')))->>'status', 'updated',
  'a case only rename is allowed');
select tests.reset();
update public.games set name_zh = '阿尔法' where name = 'ALPHA';
select tests.act_service();
select is((tests.upd('Gamma', jsonb_build_object('name_zh', '阿尔法')))->>'status',
  'updated', 'another game''s Chinese name is allowed');

-- 7. Unknown id, cover replace, dry run.
select is(public.batch_update_game(-1, '{}'::jsonb, null, null, false)->>'error', 'not_found',
  'an unknown id fails');
select is((tests.upd('ALPHA', '{}'::jsonb, 'new.webp', '#abcdef'))->>'old_cover_path',
  'alpha.webp', 'a cover replace returns the old path');
select tests.reset();
select is((select cover_path from public.games where name = 'ALPHA'), 'new.webp',
  'the new cover path was saved');
select tests.act_service();
select tests.upd('Gamma', jsonb_build_object('description', 'Dry'), null, null, true);
select tests.reset();
select is((select description from public.games where name = 'Gamma'), 'Third',
  'a dry run writes nothing');

-- 8. Members cannot call it.
select tests.act_as('00000000-0000-0000-0000-0000000000a1');
select throws_ok(
  $$select public.batch_update_game(1, '{}'::jsonb, null, null, false)$$,
  '42501', null, 'authenticated cannot run batch_update_game');
select tests.reset();

select * from finish();
rollback;
