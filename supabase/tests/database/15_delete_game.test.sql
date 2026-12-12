-- pgTAP tests for the spec 0013 amendment (delete a game): AC-34, AC-36, AC-37.
-- Run with `supabase test db`.
begin;

delete from public.games;
delete from auth.users;

select plan(24);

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

grant execute on all functions in schema tests to public;

-- a: super admin, b: admin, c: member
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'sue@example.com', '{"username": "sue"}'),
  ('00000000-0000-0000-0000-00000000000b', 'abe@example.com', '{"username": "abe"}'),
  ('00000000-0000-0000-0000-00000000000c', 'cat@example.com', '{"username": "cat"}');
update public.profiles set role = 'super_admin' where id = '00000000-0000-0000-0000-00000000000a';
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-00000000000b';

insert into public.games (name, added_by) values
  ('Target', '00000000-0000-0000-0000-00000000000c'),
  ('Sue Game', '00000000-0000-0000-0000-00000000000a'),
  ('Sue Other', '00000000-0000-0000-0000-00000000000a');

create function tests.gid(n text) returns bigint language sql as $$
  select id from public.games where name = n;
$$;
grant execute on function tests.gid(text) to public;

-- Everything that points at Target, written as postgres (passes the guards, writes no log row).
insert into public.game_owners (game_id, member_id) values
  (tests.gid('Target'), '00000000-0000-0000-0000-00000000000c'),
  (tests.gid('Target'), '00000000-0000-0000-0000-00000000000b');
insert into public.ratings (game_id, member_id, best_players, time_to_learn, luck, strategy, entertainment, recommendation)
  values (tests.gid('Target'), '00000000-0000-0000-0000-00000000000c', 3, 2, 4, 5, 6, 7);
insert into public.comments (game_id, member_id, body)
  select tests.gid('Target'), '00000000-0000-0000-0000-00000000000c', 'note ' || n
  from generate_series(1, 3) n;
insert into public.top_picks (member_id, position, game_id)
  values ('00000000-0000-0000-0000-00000000000c', 1, tests.gid('Target'));
insert into public.wishlist_entries (member_id, game_id)
  values ('00000000-0000-0000-0000-00000000000a', tests.gid('Target'));
insert into public.game_feels (game_id, feel_id)
  select tests.gid('Target'), id from public.feels where slug = 'competitive';
insert into public.game_edits (game_id, game_name, edited_by, changed, before, after)
  values (tests.gid('Target'), 'Target', '00000000-0000-0000-0000-00000000000b',
          array['name'], '{"name": "Targt"}', '{"name": "Target"}');

-- AC-36: nobody but the active super admin deletes a game ------------------------------------
select tests.act_as('00000000-0000-0000-0000-00000000000b');
select lives_ok($$ delete from public.games where name = 'Target' $$,
  'AC-36: an admin deleting a game is not an error');
select tests.act_as('00000000-0000-0000-0000-00000000000c');
select lives_ok($$ delete from public.games where name = 'Target' $$,
  'AC-36: a member deleting a game is not an error');
select tests.act_anon();
select throws_ok($$ delete from public.games where name = 'Target' $$, '42501', null,
  'AC-36: a guest cannot delete a game');

reset role;
update public.profiles set status = 'disabled' where id = '00000000-0000-0000-0000-00000000000a';
select tests.act_as('00000000-0000-0000-0000-00000000000a');
select lives_ok($$ delete from public.games where name = 'Target' $$,
  'AC-36: a disabled super admin deleting a game is not an error');
reset role;
update public.profiles set status = 'active' where id = '00000000-0000-0000-0000-00000000000a';

select is((select count(*)::int from public.games where name = 'Target'), 1,
  'AC-36: the admin, the member, the guest, and the disabled super admin deleted nothing');
select is((select count(*)::int from public.admin_actions), 0,
  'AC-37: deletes that removed nothing write no log row');

-- AC-34: the super admin deletes a game and everything that points at it goes -------------------
select tests.act_as('00000000-0000-0000-0000-00000000000a');
select is(
  (select cover_path from public.games where name = 'Target'),
  null::text,
  'the super admin reads the game before deleting');
select lives_ok($$ delete from public.games where name = 'Target' $$,
  'AC-36: the super admin deletes a game someone else added');
reset role;
select is((select count(*)::int from public.games where name = 'Target'), 0,
  'AC-34: the game is gone');
select is((select count(*)::int from public.game_owners where member_id = '00000000-0000-0000-0000-00000000000c'), 0,
  'AC-34: its owners went with it');
select is((select count(*)::int from public.ratings), 0, 'AC-34: its ratings went with it');
select is((select count(*)::int from public.comments where body like 'note %'), 0,
  'AC-34: its comments went with it');
select is((select count(*)::int from public.top_picks), 0, 'AC-34: its top picks went with it');
select is((select count(*)::int from public.wishlist_entries), 0,
  'AC-34: its wishlist entries went with it');
select is((select count(*)::int from public.game_feels), 0, 'AC-34: its tag links went with it');
select is((select count(*)::int from public.game_edits where game_name = 'Target'), 1,
  'AC-34: its edit history stays');

-- AC-37: the log ------------------------------------------------------------------------------
select is((select count(*)::int from public.admin_actions where action = 'delete_game'), 1,
  'AC-37: deleting someone else''s game logs once');
select is(
  (select details -> 'old' ->> 'name' from public.admin_actions where action = 'delete_game'),
  'Target', 'AC-37: the log keeps the full old row');
select is((select count(*)::int from public.admin_actions where action = 'delete_comment'), 0,
  'AC-37: cascaded comment deletes add no log rows');

select tests.act_as('00000000-0000-0000-0000-00000000000a');
select lives_ok($$ delete from public.games where name = 'Sue Game' $$,
  'AC-36: the super admin deletes a game they added');
reset role;
select is((select count(*)::int from public.admin_actions where action = 'delete_game'), 2,
  'AC-37: deleting their own game is logged too');
select is(
  (select admin_id::text from public.admin_actions
    where action = 'delete_game' and details -> 'old' ->> 'name' = 'Sue Game'),
  '00000000-0000-0000-0000-00000000000a', 'AC-37: the log names the super admin');

select tests.act_as('00000000-0000-0000-0000-00000000000a');
select lives_ok($$ update public.games set description = 'mine' where name = 'Sue Other' $$,
  'the super admin edits their own game');
reset role;
select is((select count(*)::int from public.admin_actions where action = 'update_game'), 0,
  'AC-37: editing their own game is still not logged');

select * from finish();
rollback;
