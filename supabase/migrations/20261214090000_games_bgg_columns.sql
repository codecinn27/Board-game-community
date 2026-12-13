-- Migration: BoardGameGeek id and overall rank on games.
-- Both are optional. No column grant for `authenticated`, so members cannot write
-- them; only the service role and SQL as postgres can.

alter table public.games
  add column bgg_id integer,
  add column bgg_rank integer,
  add constraint games_bgg_id_positive check (bgg_id > 0),
  add constraint games_bgg_rank_positive check (bgg_rank > 0);

-- One shelf game per BGG game. Games with no id are not limited.
create unique index games_bgg_id_key on public.games (bgg_id)
  where bgg_id is not null;

comment on column public.games.bgg_id is 'BoardGameGeek thing id.';
comment on column public.games.bgg_rank is
  'BoardGameGeek overall board game rank when last refreshed; null when unranked or unknown.';
