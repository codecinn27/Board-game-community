-- pgTAP tests for migration 20261214090000 (games.bgg_id and games.bgg_rank).
-- Run with `supabase test db`.
begin;

delete from public.games;

select plan(10);

select col_type_is('public', 'games', 'bgg_id', 'integer', 'bgg_id is an integer');
select col_type_is('public', 'games', 'bgg_rank', 'integer', 'bgg_rank is an integer');

select lives_ok(
  $$ insert into public.games (name, bgg_id, bgg_rank) values ('Brass', 224517, 1) $$,
  'a game can carry both'
);
select lives_ok(
  $$ insert into public.games (name) values ('No link one'), ('No link two') $$,
  'many games can have no BGG id'
);
select throws_ok(
  $$ insert into public.games (name, bgg_id) values ('Brass copy', 224517) $$,
  '23505', null, 'a BGG id is used once'
);
select throws_ok(
  $$ insert into public.games (name, bgg_id) values ('Zero id', 0) $$,
  '23514', null, 'bgg_id must be positive'
);
select throws_ok(
  $$ insert into public.games (name, bgg_rank) values ('Zero rank', 0) $$,
  '23514', null, 'bgg_rank must be positive'
);

select ok(
  has_column_privilege('anon', 'public.games', 'bgg_rank', 'select'),
  'guests can read the rank'
);
select ok(
  not has_column_privilege('authenticated', 'public.games', 'bgg_id', 'update'),
  'members cannot change bgg_id'
);
select ok(
  not has_column_privilege('authenticated', 'public.games', 'bgg_rank', 'update'),
  'members cannot change bgg_rank'
);

select * from finish();
rollback;
