import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { GAMES_TAG } from "./cache";
import { shownRank } from "./bgg-rank";
import { categoryLabel } from "./categories";
import { compareNames } from "./compare-names";
import {
  fetchOwnerRows,
  fetchProfileRows,
  fetchSearchRows,
  fetchShelfGames,
} from "./rows";
import {
  normalizeSearch,
  type CategoryGroup,
  type FilterChoice,
  type FilterChoices,
  type FilterOwner,
  type SearchRecord,
} from "./shelf-filter";
import {
  type OwnerRow,
  type ProfileRow,
  type SearchChoice,
  type SearchRow,
  type ShelfGame,
} from "./types";

export { compareNames };

export type ShelfCard = {
  id: number;
  name: string;
  coverTint: string | null;
  coverPath: string | null;
  ownerCount: number;
  /** Not drawn on the card; the sheet preview uses it. */
  avgRecommendation: number | null;
  /** BGG rank 1 to 1000, else null (spec 0007, AC-23). */
  bggRank: number | null;
  playersMin: number | null;
  playersMax: number | null;
  playTimeMin: number | null;
  playTimeMax: number | null;
};

export type ShelfData = {
  games: ShelfCard[];
  /** Members who own at least one game, A to Z. */
  owners: FilterOwner[];
  /** One record per game, in the order of `games`. */
  search: SearchRecord[];
  /** The categories used by at least one game. */
  choices: FilterChoices;
};

/** Each member who owns a game, A to Z (ties by id), each game counted once. */
function buildOwners(
  profiles: ProfileRow[],
  ownersByGame: Map<number, Set<string>>,
): FilterOwner[] {
  const counts = new Map<string, number>();
  for (const members of ownersByGame.values()) {
    for (const id of members) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return profiles
    .flatMap((profile) => {
      const gameCount = counts.get(profile.id);
      return gameCount === undefined
        ? []
        : [{ memberId: profile.id, name: profile.display_name, gameCount }];
    })
    .sort(
      (a, b) =>
        compareNames(a.name, b.name) ||
        (a.memberId < b.memberId ? -1 : a.memberId > b.memberId ? 1 : 0),
    );
}

/** The choices of one group that some game uses, in `position` order. */
function usedChoices(
  rows: SearchRow[],
  group: CategoryGroup,
  locale: string,
): FilterChoice[] {
  const used = new Map<string, SearchChoice>();
  for (const row of rows) {
    for (const choice of row[group]) used.set(choice.slug, choice);
  }
  return [...used.values()]
    .sort((a, b) => a.position - b.position || a.id - b.id)
    .map((c) => ({
      slug: c.slug,
      label: categoryLabel({ nameEn: c.name_en, nameZh: c.name_zh }, locale),
    }));
}

/** Pure: everything the shelf shows, from the row sets. */
export function buildShelfData(
  games: ShelfGame[],
  profiles: ProfileRow[],
  owners: OwnerRow[],
  searchRows: SearchRow[] = [],
  locale = "en",
): ShelfData {
  const gameIds = new Set(games.map((g) => g.id));
  const ownersByGame = new Map<number, Set<string>>();
  for (const o of owners) {
    if (!gameIds.has(o.game_id)) continue;
    const members = ownersByGame.get(o.game_id) ?? new Set<string>();
    members.add(o.member_id);
    ownersByGame.set(o.game_id, members);
  }

  const rowsById = new Map(searchRows.map((row) => [row.id, row]));
  const sorted = [...games].sort(
    (a, b) => compareNames(a.name, b.name) || a.id - b.id,
  );

  return {
    games: sorted.map((g) => ({
      id: g.id,
      name: g.name,
      coverTint: g.cover_tint,
      coverPath: g.cover_path,
      ownerCount: ownersByGame.get(g.id)?.size ?? 0,
      avgRecommendation: g.avg_recommendation,
      bggRank: shownRank(g.bgg_rank),
      playersMin: g.players_min,
      playersMax: g.players_max,
      playTimeMin: g.play_time_min,
      playTimeMax: g.play_time_max,
    })),
    owners: buildOwners(profiles, ownersByGame),
    search: sorted.map((g) => {
      const row = rowsById.get(g.id);
      // Both languages, whatever the page shows (spec 0021, AC-2).
      const names =
        row === undefined ? [g.name] : [row.name, row.name_zh ?? ""];
      return {
        id: g.id,
        names: names.map(normalizeSearch).filter((name) => name !== ""),
        ownerIds: [...(ownersByGame.get(g.id) ?? [])],
        playersMin: g.players_min,
        playersMax: g.players_max,
        playTimeMin: g.play_time_min,
        playTimeMax: g.play_time_max,
        feels: row?.feels.map((c) => c.slug) ?? [],
        themes: row?.themes.map((c) => c.slug) ?? [],
        mechanics: row?.mechanics.map((c) => c.slug) ?? [],
      };
    }),
    choices: {
      feels: usedChoices(searchRows, "feels", locale),
      themes: usedChoices(searchRows, "themes", locale),
      mechanics: usedChoices(searchRows, "mechanics", locale),
    },
  };
}

/**
 * Everything the shelf shows, from the database, cached for 5 minutes under the
 * `games` tag. `locale` is an argument, so the cache keeps one entry per language.
 */
export async function getShelfData(locale: string): Promise<ShelfData> {
  "use cache";
  cacheLife("games");
  cacheTag(GAMES_TAG);

  const client = createPublicClient();
  const [games, owners, profiles, searchRows] = await Promise.all([
    fetchShelfGames(client, locale),
    fetchOwnerRows(client),
    fetchProfileRows(client),
    fetchSearchRows(client),
  ]);
  return buildShelfData(games, profiles, owners, searchRows, locale);
}
