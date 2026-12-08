-- pgTAP tests for migration 17 (spec 0020: batch add games).
-- Run with `supabase test db`.
begin;

delete from public.games;
delete from auth.users;
delete from public.game_edits;

select plan(47);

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

-- Calls batch_add_game with fixed numbers and text; the rest are parameters.
create function tests.add(
  p_member uuid, p_name text, p_name_zh text default null,
  p_cover text default null, p_tint text default null, p_dry boolean default false,
  p_feels text[] default '{}', p_themes text[] default '{}', p_mechs text[] default '{}',
  p_email text default 'Someone@Example.com '
) returns jsonb language sql as $$
  select public.batch_add_game(
    p_member, p_email, p_name, p_name_zh, 'A description', null,
    2::smallint, 4::smallint, 30::smallint, 60::smallint,
    p_feels, p_themes, p_mechs, p_cover, p_tint, p_dry);
$$;

grant execute on all functions in schema tests to public;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'ann@example.com', '{"username":"ann_a","full_name":"Ann"}'),
  ('00000000-0000-0000-0000-0000000000ad', 'admin@example.com', '{"username":"admin_a","full_name":"Admin"}'),
  ('00000000-0000-0000-0000-0000000000d1', 'off@example.com', '{"username":"off_d","full_name":"Off"}');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000ad';
update public.profiles set status = 'disabled' where id = '00000000-0000-0000-0000-0000000000d1';

insert into public.games (name, name_zh, cover_path, cover_tint)
  values ('Old Covered', '旧', 'old.webp', '#112233');
insert into public.games (name, cover_tint) values ('Old Bare', '#445566');
insert into public.games (name) values ('Old Bare Two');
update public.games set reviewed_at = now() where name in ('Old Covered', 'Old Bare', 'Old Bare Two');

-- Objects and defaults -------------------------------------------------------------------
select is((select added_via::text from public.games where name = 'Old Covered'), 'app',
  'existing rows read as added_via app');

-- Members and guests are refused -----------------------------------------------------------
select tests.act_as('00000000-0000-0000-0000-0000000000ad');
select throws_ok($$ select tests.add(null, 'Sneaky') $$, '42501', null,
  'AC-1: even an admin cannot call batch_add_game');
select throws_ok($$ select public.batch_member('ann@example.com') $$, '42501', null,
  'AC-4: an admin cannot call batch_member');
select throws_ok($$ update public.games set added_via = 'batch' where name = 'Old Bare' $$, '42501', null,
  'a member has no update grant on added_via');

-- Member lookup ----------------------------------------------------------------------------
select tests.act_service();
select is(public.batch_member('  ANN@example.com '), '00000000-0000-0000-0000-0000000000a1'::uuid,
  'AC-4: the email matches ignoring case and spaces');
select is(public.batch_member('off@example.com'), null::uuid, 'AC-4: a disabled member is no match');
select is(public.batch_member('nobody@example.com'), null::uuid, 'AC-4: an unknown email is no match');

-- Dry run writes nothing -------------------------------------------------------------------
select is(tests.add('00000000-0000-0000-0000-0000000000a1', 'Brass', null, 'x.jpg', null, true) ->> 'status',
  'created', 'AC-12: dry run reports created for a new name');
select is(tests.add(null, 'Old Bare', null, 'x.jpg', null, true),
  jsonb_build_object('status', 'exists', 'game_id', tests.gid('Old Bare'), 'cover_filled', true,
    'unknown_categories', '[]'::jsonb),
  'AC-12: dry run reports exists and a cover that would fill');
select is(tests.add(null, 'Old Covered', null, 'x.jpg', null, true) ->> 'cover_filled', 'false',
  'AC-12: dry run knows an existing cover stays');
select is(tests.add(null, 'Fresh', '旧', null, null, true) ->> 'error', 'name_zh_taken',
  'AC-12: dry run reports a taken Chinese name');
select tests.reset();
select is((select count(*)::int from public.games), 3, 'AC-12: dry run created no game');
select is((select count(*)::int from public.game_edits), 0, 'AC-12: dry run wrote no history');
select is((select cover_path from public.games where name = 'Old Bare'), null, 'AC-12: dry run filled no cover');

-- Create, matched member ---------------------------------------------------------------------
select tests.act_service();
select is(
  tests.add('00000000-0000-0000-0000-0000000000a1', 'Brass: Birmingham', '工业革命', 'b.jpg', '#8a5a3c', false,
    array['strategy', 'nope'], array['historical'], array['trading', 'resource-management']) ->> 'status',
  'created', 'AC-5: a new name is created');
select tests.reset();
select is(
  (select added_via::text || '|' || source_kind::text || '|' || added_by::text || '|' || cover_path || '|' || cover_tint
   from public.games where name = 'Brass: Birmingham'),
  'batch|manual|00000000-0000-0000-0000-0000000000a1|b.jpg|#8a5a3c',
  'AC-5: the row has added_via batch, manual source, adder, cover, and tint');
select is((select reviewed_at from public.games where name = 'Brass: Birmingham'), null,
  'AC-5: a batch game starts unreviewed');
select is((select count(*)::int from public.game_owners where game_id = tests.gid('Brass: Birmingham')
  and member_id = '00000000-0000-0000-0000-0000000000a1'), 1, 'AC-4: the member owns it');
select is((select count(*)::int from public.game_feels where game_id = tests.gid('Brass: Birmingham')), 1,
  'AC-10: the known feel is linked, the unknown one dropped');
select is((select count(*)::int from public.game_mechanics where game_id = tests.gid('Brass: Birmingham')), 2,
  'AC-10: both mechanics are linked');
select is((select count(*)::int from public.game_batch_submissions), 0,
  'AC-4: a matched member leaves no submission row');

select tests.act_service();
select is(tests.add(null, 'Lost', null, null, null, false, array['nope', 'strategy'], array['space-opera']) -> 'unknown_categories',
  '["feels:nope", "themes:space-opera"]'::jsonb, 'AC-10: unknown slugs come back as warnings');

-- Retry and repeats ----------------------------------------------------------------------------
select is(tests.add('00000000-0000-0000-0000-0000000000a1', 'brass birmingham!') ->> 'status',
  'owned_existing', 'AC-6: the same normalized name reads as owned_existing');
select is((tests.add('00000000-0000-0000-0000-0000000000ad', 'Brass: Birmingham') ->> 'game_id')::bigint,
  tests.gid('Brass: Birmingham'), 'AC-6: an existing game returns its id');
select tests.reset();
select is((select count(*)::int from public.games where name_normalized = 'brassbirmingham'), 1,
  'AC-6: a retry makes no copy');
select is((select count(*)::int from public.game_owners where game_id = tests.gid('Brass: Birmingham')), 2,
  'AC-6: the second member becomes an owner too');
select is((select name_zh from public.games where name = 'Brass: Birmingham'), '工业革命',
  'AC-6: an existing game keeps its details');

select tests.act_service();
select is(tests.add(null, 'Something New', ' 工业革命 '),
  jsonb_build_object('status', 'failed', 'error', 'name_zh_taken',
    'existing_game_id', tests.gid('Brass: Birmingham'), 'unknown_categories', '[]'::jsonb),
  'AC-6: a new name with a taken Chinese name fails');
select is(tests.add(null, 'Old Covered', '工业革命') ->> 'status', 'exists',
  'AC-6: the Chinese name is ignored for an existing game');

-- Unmatched email ------------------------------------------------------------------------------
select is(tests.add(null, 'Orphan') ->> 'status', 'created', 'AC-4: an unmatched batch still creates');
select tests.reset();
select is((select added_by from public.games where name = 'Orphan'), null, 'AC-4: no adder');
select is((select count(*)::int from public.game_owners where game_id = tests.gid('Orphan')), 0, 'AC-4: no owner');
select is((select email from public.game_batch_submissions where game_id = tests.gid('Orphan')),
  'someone@example.com', 'AC-4: the email is kept, trimmed and lowercased');

-- Cover fill -----------------------------------------------------------------------------------
select tests.act_service();
select is(tests.add(null, 'Old Covered', null, 'new.webp') ->> 'cover_filled', 'false',
  'AC-7: an existing cover is never replaced');
select is(tests.add(null, 'Old Bare', null, 'fill.webp') ->> 'cover_filled', 'true',
  'AC-7: an empty cover is filled');
select is(tests.add(null, 'Old Bare', null, 'second.webp') ->> 'cover_filled', 'false',
  'AC-7: a second fill loses');
select is(tests.add(null, 'Old Bare Two', null, 'two.jpg', '#abcdef') ->> 'cover_filled', 'true',
  'AC-7: a fill with a tint');
select tests.reset();
select is(
  (select cover_path || '|' || cover_tint || '|' || coalesce(reviewed_at::text, 'null') from public.games where name = 'Old Bare'),
  'fill.webp|#445566|null', 'AC-7: the old tint stays and the game moves back to To review');
select is((select cover_path from public.games where name = 'Old Covered'), 'old.webp',
  'AC-7: the covered game keeps its cover');
select is(
  (select changed from public.game_edits where game_id = tests.gid('Old Bare')),
  array['cover_path', 'reviewed'], 'AC-7: history lists only the changed fields');
select is(
  (select edited_by from public.game_edits where game_id = tests.gid('Old Bare')),
  null::uuid, 'AC-7: the history row has no editor');
select is(
  (select changed from public.game_edits where game_id = tests.gid('Old Bare Two')),
  array['cover_path', 'cover_tint', 'reviewed'], 'AC-7: a new tint is in the history');
select is((select count(*)::int from public.game_edits), 2, 'AC-7: one history row per fill');

-- Review clears the submission; only admins read it ---------------------------------------------
select tests.act_as('00000000-0000-0000-0000-0000000000a1');
select is((select count(*)::int from public.game_batch_submissions), 0,
  'AC-14: a member sees no submission rows');
select tests.act_as('00000000-0000-0000-0000-0000000000ad');
select is((select count(*)::int from public.game_batch_submissions), 2,
  'AC-14: an admin reads both submission rows (Orphan and Lost)');
select is(public.set_game_reviewed(tests.gid('Orphan'), true), 'ok', 'the admin marks it reviewed');
select tests.reset();
select is((select count(*)::int from public.game_batch_submissions), 1,
  'AC-14: marking it reviewed deletes the email');

select * from finish();
rollback;
