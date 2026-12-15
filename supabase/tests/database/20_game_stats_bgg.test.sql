-- pgTAP tests for migration 20261215090000 (game_stats shows the BGG numbers).
-- Run with `supabase test db`.
begin;

delete from public.games;

select plan(9);

select has_column('public', 'game_stats', 'bgg_id', 'game_stats shows bgg_id');
select has_column('public', 'game_stats', 'bgg_rank', 'game_stats shows bgg_rank');
select has_column('public', 'game_stats', 'owner_count', 'and still the owner count');
select has_index('public', 'games', 'games_bgg_rank_idx', 'the rank has an index');

insert into public.games (name, bgg_id, bgg_rank) values ('Brass', 224517, 1);

select is(
  (select bgg_rank from public.game_stats where name = 'Brass'),
  1,
  'the view carries the rank'
);

select ok(
  has_table_privilege('anon', 'public.game_stats', 'select'),
  'guests can read game_stats'
);
select ok(
  has_table_privilege('authenticated', 'public.game_stats', 'select'),
  'members can read game_stats'
);

-- Members still cannot write the rank: 42501 is "insufficient privilege".
set local role authenticated;
select throws_ok(
  $$ update public.games set bgg_rank = 2 where name = 'Brass' $$,
  '42501', null, 'a member cannot change bgg_rank'
);
select throws_ok(
  $$ update public.games set bgg_id = 5 where name = 'Brass' $$,
  '42501', null, 'a member cannot change bgg_id'
);
reset role;

select * from finish();
rollback;
