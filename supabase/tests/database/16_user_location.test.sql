-- pgTAP tests for spec 0019 (user location): AC-1, AC-3, AC-10.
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

grant execute on all functions in schema tests to public;

-- a: valid Malaysian location at sign up, b: valid foreign location at sign up,
-- c: bad metadata (still gets an account, no location), d: disabled member.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'ann@example.com',
   '{"username": "ann", "location_country": "MY", "location_state": "penang"}'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.com',
   '{"username": "bob", "location_country": "SG"}'),
  ('00000000-0000-0000-0000-00000000000c', 'cat@example.com',
   '{"username": "cat", "location_country": "MY", "location_state": "atlantis"}'),
  ('00000000-0000-0000-0000-00000000000d', 'dan@example.com',
   '{"username": "dan"}');
update public.profiles set status = 'disabled'
  where id = '00000000-0000-0000-0000-00000000000d';

-- The sign up trigger (AC-3)
select is(
  (select location_country || '/' || location_state from public.profiles
    where id = '00000000-0000-0000-0000-00000000000a'),
  'MY/penang', 'valid Malaysian metadata is saved');
select is(
  (select location_country from public.profiles
    where id = '00000000-0000-0000-0000-00000000000b'),
  'SG', 'valid foreign metadata is saved');
select is(
  (select location_state from public.profiles
    where id = '00000000-0000-0000-0000-00000000000b'),
  null, 'a foreign country has no state');
select is(
  (select count(*)::int from public.profiles
    where id = '00000000-0000-0000-0000-00000000000c'
      and location_country is null and location_state is null),
  1, 'bad metadata still creates the account, with no location');

-- The shape rules (AC-1), checked as postgres
select throws_ok(
  $$update public.profiles set location_country = 'MY', location_state = null
    where id = '00000000-0000-0000-0000-00000000000c'$$,
  '23514', null, 'Malaysia needs a state');
select throws_ok(
  $$update public.profiles set location_country = 'SG', location_state = 'penang'
    where id = '00000000-0000-0000-0000-00000000000c'$$,
  '23514', null, 'a foreign country cannot have a state');
select throws_ok(
  $$update public.profiles set location_country = 'MY', location_state = 'atlantis'
    where id = '00000000-0000-0000-0000-00000000000c'$$,
  '23514', null, 'an unknown state key is refused');
select throws_ok(
  $$update public.profiles set location_country = 'sg', location_state = null
    where id = '00000000-0000-0000-0000-00000000000c'$$,
  '23514', null, 'a lowercase country code is refused');
select throws_ok(
  $$update public.profiles set location_country = null, location_state = 'penang'
    where id = '00000000-0000-0000-0000-00000000000c'$$,
  '23514', null, 'a state without a country is refused');

-- Members write only their own, and only while active (AC-1)
select tests.act_as('00000000-0000-0000-0000-00000000000c');
select lives_ok(
  $$update public.profiles set location_country = 'MY', location_state = 'selangor'
    where id = '00000000-0000-0000-0000-00000000000c'$$,
  'a member sets their own location');
select is(
  (select location_state from public.profiles
    where id = '00000000-0000-0000-0000-00000000000c'),
  'selangor', 'the new location is saved');
select lives_ok(
  $$update public.profiles set location_country = 'JP', location_state = null
    where id = '00000000-0000-0000-0000-00000000000c'$$,
  'moving abroad clears the state in the same update');
update public.profiles set location_country = 'MY', location_state = 'johor'
  where id = '00000000-0000-0000-0000-00000000000a';
select is(
  (select location_state from public.profiles
    where id = '00000000-0000-0000-0000-00000000000a'),
  'penang', 'a member cannot change someone else''s location');

select tests.act_as('00000000-0000-0000-0000-00000000000d');
update public.profiles set location_country = 'JP', location_state = null
  where id = '00000000-0000-0000-0000-00000000000d';
select is(
  (select location_country from public.profiles
    where id = '00000000-0000-0000-0000-00000000000d'),
  null, 'a disabled member cannot set a location');

-- Visitors never read a location (AC-10)
select tests.act_anon();
select throws_ok(
  $$select location_country from public.profiles$$,
  '42501', null, 'anon cannot select location_country');
select throws_ok(
  $$select location_state from public.profiles$$,
  '42501', null, 'anon cannot select location_state');

reset role;
select * from finish();
rollback;
