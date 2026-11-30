-- pgTAP tests for spec 0016 (AC-1, 2, 11 to 13): the super admin, the invite
-- code, the member list, and admin roles. Run with `supabase test db`.
begin;

delete from public.games;
delete from auth.users;

select plan(40);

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

-- a: super admin, b: admin, c: member, d: disabled member, e: disabled admin
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'sue@example.com', '{"username": "sue", "full_name": "Sue"}'),
  ('00000000-0000-0000-0000-00000000000b', 'abe@example.com', '{"username": "abe", "full_name": "Abe"}'),
  ('00000000-0000-0000-0000-00000000000c', 'cat@example.com', '{"username": "cat", "full_name": "Cat 100%"}'),
  ('00000000-0000-0000-0000-00000000000d', 'dot@example.com', '{"username": "dot", "full_name": "Dot"}'),
  ('00000000-0000-0000-0000-00000000000e', 'eli@example.com', '{"username": "eli", "full_name": "Eli"}');
update public.profiles set role = 'super_admin' where id = '00000000-0000-0000-0000-00000000000a';
update public.profiles set role = 'admin' where id in
  ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000e');
update public.profiles set status = 'disabled' where id in
  ('00000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-00000000000e');
update public.community_settings set invite_code = null;

select throws_ok($$ update public.profiles set role = 'super_admin'
  where id = '00000000-0000-0000-0000-00000000000b' $$,
  '23505', null, 'AC-1: a second super admin is refused');

-- Super admin ----------------------------------------------------------------
select tests.act_as('00000000-0000-0000-0000-00000000000a');
select ok(private.is_admin(), 'AC-2: the super admin passes is_admin');
select ok(private.is_super_admin(), 'the super admin passes is_super_admin');
select is(public.get_invite_code(), null, 'no code means null');
select lives_ok($$ select public.set_invite_code('  Board-Night-1  ') $$,
  'the super admin sets a code');
select is(public.get_invite_code(), 'Board-Night-1', 'the code is saved trimmed');
select throws_ok($$ select public.set_invite_code('abc') $$,
  '22023', null, 'too short is refused');
select throws_ok($$ select public.set_invite_code(repeat('a', 65)) $$,
  '22023', null, 'too long is refused');
select throws_ok($$ select public.set_invite_code('      ') $$,
  '22023', null, 'only spaces is refused');
select is((select count(*) from public.list_members('', 0)), 5::bigint,
  'AC-11: the super admin lists every member');
select is((select email from public.list_members('CAT@', 0)), 'cat@example.com',
  'search matches email, capitals ignored');
select is((select count(*) from public.list_members('%', 0)), 1::bigint,
  'a percent sign is plain text');
select is((select count(*) from public.list_members('_', 0)), 0::bigint,
  'an underscore is plain text');
select is((select max(total) from public.list_members('', 4)), 5::bigint,
  'total counts every match, not the page');
select lives_ok($$ select public.set_member_role('00000000-0000-0000-0000-00000000000c', 'admin') $$,
  'AC-12: the super admin makes a member an admin');
select is((select role::text from public.profiles where id = '00000000-0000-0000-0000-00000000000c'),
  'admin', 'the role is saved');
select lives_ok($$ select public.set_member_role('00000000-0000-0000-0000-00000000000c', 'member') $$,
  'the super admin removes an admin');
select throws_ok($$ select public.set_member_role('00000000-0000-0000-0000-00000000000d', 'admin') $$,
  '22023', null, 'a disabled account cannot be made an admin');
select throws_ok($$ select public.set_member_role('00000000-0000-0000-0000-00000000000a', 'member') $$,
  '42501', null, 'the super admin cannot change their own role');
select throws_ok($$ select public.set_member_role('00000000-0000-0000-0000-00000000000c', 'super_admin') $$,
  '42501', null, 'AC-1: the app cannot give the super admin role');
select throws_ok($$ select public.set_member_role('00000000-0000-0000-0000-0000000000ff', 'admin') $$,
  'P0002', null, 'an unknown member is refused');
select throws_ok($$ update public.community_settings set invite_code = 'direct-write' $$,
  '42501', null, 'AC-13: even the super admin cannot write the table directly');
select lives_ok($$ select public.set_invite_code(null) $$, 'null removes the code');
select is(public.get_invite_code(), null, 'joining is open again');

-- Admin ----------------------------------------------------------------------
select tests.act_as('00000000-0000-0000-0000-00000000000b');
select lives_ok($$ select public.get_invite_code() $$, 'an admin reads the code');
select throws_ok($$ select public.set_invite_code('admin-code-1') $$,
  '42501', null, 'AC-13: an admin cannot set the code');
select throws_ok($$ select * from public.list_members('', 0) $$,
  '42501', null, 'an admin cannot list members');
select throws_ok($$ select public.set_member_role('00000000-0000-0000-0000-00000000000c', 'admin') $$,
  '42501', null, 'an admin cannot set roles');
select throws_ok($$ select public.admin_set_member_status('00000000-0000-0000-0000-00000000000a', 'disabled') $$,
  '42501', null, 'AC-13: an admin cannot disable the super admin');
select throws_ok($$ select * from public.community_settings $$,
  '42501', null, 'an admin cannot read the table');

-- Member, disabled admin, guest ----------------------------------------------
select tests.act_as('00000000-0000-0000-0000-00000000000c');
select throws_ok($$ select public.get_invite_code() $$,
  '42501', null, 'a member cannot read the code');
select throws_ok($$ select * from public.community_settings $$,
  '42501', null, 'a member cannot read the table');
select throws_ok($$ update public.profiles set role = 'super_admin'
  where id = '00000000-0000-0000-0000-00000000000c' $$,
  '42501', null, 'a member cannot give themselves a role');

select tests.act_as('00000000-0000-0000-0000-00000000000e');
select ok(not private.is_admin(), 'a disabled admin loses admin access');
select throws_ok($$ select public.get_invite_code() $$,
  '42501', null, 'a disabled admin cannot read the code');

select tests.act_anon();
select throws_ok($$ select public.get_invite_code() $$,
  '42501', null, 'a guest cannot read the code');
select throws_ok($$ select public.set_invite_code(null) $$,
  '42501', null, 'a guest cannot remove the code');
select throws_ok($$ select * from public.community_settings $$,
  '42501', null, 'a guest cannot read the table');

-- Disabled super admin, and a missing settings row ---------------------------
reset role;
update public.profiles set status = 'disabled' where id = '00000000-0000-0000-0000-00000000000a';
select tests.act_as('00000000-0000-0000-0000-00000000000a');
select throws_ok($$ select public.set_invite_code('still-here-1') $$,
  '42501', null, 'a disabled super admin can do nothing');

reset role;
delete from public.community_settings;
select tests.act_as('00000000-0000-0000-0000-00000000000b');
select throws_ok($$ select public.get_invite_code() $$,
  'P0002', null, 'a missing row raises, it is not read as open');

select * from finish();
rollback;
