-- pgTAP tests for the tags on the Add form (spec 0013 amendment 2026-12-12, AC-27 to AC-29).
-- Run with `supabase test db`.
begin;

delete from public.games;
delete from auth.users;

select plan(16);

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

create function tests.act_anon() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  set local role anon;
end;
$$;

create function tests.reset() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '', true);
end;
$$;

grant execute on all functions in schema tests to public;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'ann@example.com', '{"username":"ann_a","full_name":"Ann"}'),
  ('00000000-0000-0000-0000-0000000000a2', 'bo@example.com', '{"username":"bo_b","full_name":"Bo"}');

-- Ann adds a game with tags --------------------------------------------------------
select tests.act_as('00000000-0000-0000-0000-0000000000a1');
select lives_ok(
  $$ select public.add_game('Tagged Game', 2::smallint, 4::smallint, 30::smallint, 60::smallint, null,
       array['party-games', 'competitive'], array['fantasy'], array['trading', 'engine-building', 'trading']) $$,
  'AC-27: a member can add a game with tags');
select is(
  (select count(*)::int from public.game_feels l join public.games g on g.id = l.game_id where g.name = 'Tagged Game'),
  2, 'AC-27: both feels are linked');
select is(
  (select count(*)::int from public.game_themes l join public.games g on g.id = l.game_id where g.name = 'Tagged Game'),
  1, 'AC-27: the theme is linked');
select is(
  (select count(*)::int from public.game_mechanics l join public.games g on g.id = l.game_id where g.name = 'Tagged Game'),
  2, 'AC-28: a repeated slug is stored once');
select is(
  (select count(*)::int from public.game_owners o join public.games g on g.id = o.game_id where g.name = 'Tagged Game'),
  1, 'AC-27: the adder is still the owner');

-- Old six argument call and empty lists ----------------------------------------------
select lives_ok($$ select public.add_game('Plain Game', null, null, null, null, null) $$,
  'AC-27: the six argument call still works');
select is(
  (select count(*)::int from public.game_feels l join public.games g on g.id = l.game_id where g.name = 'Plain Game'),
  0, 'AC-27: no lists means no links');
select lives_ok($$ select public.add_game('Null Lists', null, null, null, null, null, null, null, null) $$,
  'AC-28: null lists count as empty');

-- Unknown slug writes nothing ---------------------------------------------------------
select throws_ok(
  $$ select public.add_game('Bad Tag Game', null, null, null, null, null, array['nope'], '{}', '{}') $$,
  '23503', null, 'AC-28: an unknown slug raises 23503');
select is((select count(*)::int from public.games where name = 'Bad Tag Game'), 0,
  'AC-28: the refused call left no game behind');
select throws_ok(
  $$ select public.add_game('Wrong Group', null, null, null, null, null, array['fantasy'], '{}', '{}') $$,
  '23503', null, 'AC-28: a slug from the wrong group raises 23503');

-- Members cannot write the link tables themselves -------------------------------------
select throws_ok(
  $$ insert into public.game_feels (game_id, feel_id)
     select g.id, f.id from public.games g, public.feels f
     where g.name = 'Plain Game' and f.slug = 'strategy' $$,
  '42501', null, 'AC-29: a member cannot insert a link directly');

-- The helper checks who added the game and whether it is reviewed ------------------------
select tests.act_as('00000000-0000-0000-0000-0000000000a2');
select throws_ok(
  $$ select private.link_game_tags((select id from public.games where name = 'Plain Game'), array['strategy'], '{}', '{}') $$,
  '42501', null, 'AC-29: another member cannot tag a game they did not add');

select tests.reset();
update public.games set reviewed_at = now() where name = 'Plain Game';
select tests.act_as('00000000-0000-0000-0000-0000000000a1');
select throws_ok(
  $$ select private.link_game_tags((select id from public.games where name = 'Plain Game'), array['strategy'], '{}', '{}') $$,
  '42501', null, 'AC-29: the adder cannot tag a game once it is reviewed');

select tests.act_anon();
select throws_ok(
  $$ select private.link_game_tags(1, '{}', '{}', '{}') $$,
  '42501', null, 'AC-29: a guest cannot call the helper');
select throws_ok($$ select public.add_game('Guest Game', null, null, null, null, null, array['strategy'], '{}', '{}') $$,
  '42501', null, 'AC-29: a guest cannot add a tagged game');

select * from finish();
rollback;
