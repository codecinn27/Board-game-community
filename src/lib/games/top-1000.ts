import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { GAMES_TAG } from "./cache";
import { localized } from "./localized";
import {
  TOP_BLOCK_SIZE,
  TOP_MAX,
  isTopOffset,
  type TopBlock,
  type TopGame,
} from "./top-1000-shared";

// The Top 1000 read (spec 0024). Components never query: the Server Action in
// `src/components/top-1000/actions.ts` calls `getTopGamesBlock`, then
// `buildTopBlock` picks the language.

/** One `game_stats` row as the page reads it. */
export type TopRow = {
  id: number | null;
  name: string | null;
  name_zh: string | null;
  bgg_rank: number | null;
  cover_path: string | null;
  cover_tint: string | null;
  players_min: number | null;
  players_max: number | null;
  play_time_min: number | null;
  play_time_max: number | null;
  owner_count: number | null;
  avg_recommendation: number | null;
};

/** The rows of one block, before the language is picked. */
export type RawTopBlock = { rows: TopRow[]; hasMore: boolean };

/**
 * One block of ranked games, in rank then id order. It reads 51 rows to learn
 * whether a next block exists. Anything but a real offset throws, so no caller
 * can ask the database for an odd range.
 */
export async function getTopGamesBlock(offset: number): Promise<RawTopBlock> {
  "use cache";
  cacheLife("games");
  cacheTag(GAMES_TAG);

  if (!isTopOffset(offset)) throw new Error(`Not a Top 1000 offset: ${offset}`);
  const { data, error } = await createPublicClient()
    .from("game_stats")
    .select(
      "id, name, name_zh, bgg_rank, cover_path, cover_tint, players_min, players_max, play_time_min, play_time_max, owner_count, avg_recommendation",
    )
    .gte("bgg_rank", 1)
    .lte("bgg_rank", TOP_MAX)
    .order("bgg_rank", { ascending: true })
    .order("id", { ascending: true })
    .range(offset, offset + TOP_BLOCK_SIZE);
  if (error) throw new Error(`Could not read the Top 1000: ${error.message}`);
  return toRawBlock(data, offset);
}

/** The first 50 rows, and whether a 51st exists below the 1000 row limit. */
export function toRawBlock(rows: TopRow[], offset: number): RawTopBlock {
  return {
    rows: rows.slice(0, TOP_BLOCK_SIZE),
    hasMore: rows.length > TOP_BLOCK_SIZE && offset + TOP_BLOCK_SIZE < TOP_MAX,
  };
}

function toTopGame(row: TopRow, locale: string): TopGame | null {
  if (row.id === null || row.name === null || row.bgg_rank === null) {
    return null;
  }
  const name = localized(row.name, row.name_zh, locale);
  return {
    id: row.id,
    rank: row.bgg_rank,
    name,
    // The English name stays visible under the Chinese one.
    subName: name !== row.name ? row.name : null,
    coverPath: row.cover_path,
    coverTint: row.cover_tint,
    playersMin: row.players_min,
    playersMax: row.players_max,
    playTimeMin: row.play_time_min,
    playTimeMax: row.play_time_max,
    ownerCount: row.owner_count ?? 0,
    avgRecommendation: row.avg_recommendation,
  };
}

/** Plain data for the browser: the names in the viewer's language. */
export function buildTopBlock(raw: RawTopBlock, locale: string): TopBlock {
  const games: TopGame[] = [];
  for (const row of raw.rows) {
    const game = toTopGame(row, locale);
    if (game !== null) games.push(game);
  }
  return { games, hasMore: raw.hasMore };
}
