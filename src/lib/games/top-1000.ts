import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { GAMES_TAG } from "./cache";
import { localized } from "./localized";
import {
  isTopPage,
  topPageRanks,
  type TopGame,
  type TopPage,
} from "./top-1000-shared";

// The Top 1000 read (spec 0024, pages from spec 0025). Components never query:
// the Server Action in `src/components/top-1000/actions.ts` calls
// `getTopGamesPage`, then `buildTopPage` picks the language.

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

/**
 * One page of ranked games: every game whose rank falls in the page's range
 * (page 3 is ranks 201 to 300), in rank then id order. A page can hold fewer
 * than 100 games when ranks are missing from the shelf. Anything but a real
 * page throws, so no caller can ask the database for an odd range.
 */
export async function getTopGamesPage(page: number): Promise<TopRow[]> {
  "use cache";
  cacheLife("games");
  cacheTag(GAMES_TAG);

  if (!isTopPage(page)) throw new Error(`Not a Top 1000 page: ${page}`);
  const { first, last } = topPageRanks(page);
  const { data, error } = await createPublicClient()
    .from("game_stats")
    .select(
      "id, name, name_zh, bgg_rank, cover_path, cover_tint, players_min, players_max, play_time_min, play_time_max, owner_count, avg_recommendation",
    )
    .gte("bgg_rank", first)
    .lte("bgg_rank", last)
    .order("bgg_rank", { ascending: true })
    .order("id", { ascending: true });
  if (error) throw new Error(`Could not read the Top 1000: ${error.message}`);
  return data;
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
export function buildTopPage(
  page: number,
  rows: TopRow[],
  locale: string,
): TopPage {
  const games: TopGame[] = [];
  for (const row of rows) {
    const game = toTopGame(row, locale);
    if (game !== null) games.push(game);
  }
  return { page, games };
}
