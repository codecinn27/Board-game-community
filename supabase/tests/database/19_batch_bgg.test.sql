-- pgTAP tests for migration 20261214100000 (batch add and update save BGG numbers).
-- Run with `supabase test db`.
begin;

delete from public.games;
delete from public.game_edits;

select plan(12);

create function pg_temp.add(
  p_name text, p_bgg_id integer default null, p_rank integer default null
) returns jsonb language sql as $$
  select public.batch_add_game(
    null, 'catalog@example.com', p_name, null, null, null,
    null, null, null, null, '{}', '{}', '{}', null, null, false,
    p_bgg_id, p_rank);
$$;

create function pg_temp.upd(p_name text, p_fields jsonb) returns jsonb language sql as $$
  select public.batch_update_game(
    (select id from public.games where name = p_name), p_fields, null, null, false);
$$;

create function pg_temp.bgg(p_name text) returns text language sql as $$
  select concat_ws('/', coalesce(bgg_id::text, '-'), coalesce(bgg_rank::text, '-'))
    from public.games where name = p_name;
$$;

-- Batch add -------------------------------------------------------------------------------
select is(pg_temp.add('Brass', 224517, 1) ->> 'status', 'created', 'a new game is saved');
select is(pg_temp.bgg('Brass'), '224517/1', 'with both numbers');
select is(pg_temp.add('Brass Other Name', 224517, 9) ->> 'status', 'exists',
  'the BGG id finds the game before the name');
select is(pg_temp.bgg('Brass'), '224517/1', 'a saved rank is not replaced by batch add');

insert into public.games (name, reviewed_at) values ('Azul', now());
select is(pg_temp.add('Azul', 230802, 80) ->> 'bgg_filled', 'true', 'empty numbers are filled');
select is(pg_temp.bgg('Azul'), '230802/80', 'on the existing game');
select ok((select reviewed_at is not null from public.games where name = 'Azul'),
  'filling BGG numbers keeps the game reviewed');
select is(pg_temp.add('Azul', 999, 5) ->> 'bgg_id_kept', 'true', 'another id is not written');

-- Batch update ----------------------------------------------------------------------------
select is(pg_temp.upd('Azul', '{"bgg_rank": 75}') ->> 'status', 'updated', 'the rank is refreshed');
select ok((select reviewed_at is not null from public.games where name = 'Azul'),
  'a rank change keeps the game reviewed');
select is(pg_temp.upd('Azul', '{"bgg_id": 224517}') ->> 'error', 'bgg_id_taken',
  'an id another game holds is refused');
select is((select pg_temp.upd('Azul', '{"bgg_id": 5}') ->> 'status') || ' ' || pg_temp.bgg('Azul'),
  'updated 5/-', 'a new id drops the old rank');

select * from finish();
rollback;
