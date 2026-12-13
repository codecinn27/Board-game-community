// The game details export for the ChatGPT prompt (spec 0023, AC-17). Pure: the query
// parser, the row shaper, and the gap rule. The route reads the rows.

export const DETAILS_MAX_IDS = 200;

export type DetailsQuery =
  | { ok: true; ids: number[] | null; missing: boolean }
  | { ok: false; message: string };

/** `?ids=12,15,20` and `?missing=true|false`; anything else is a 400. */
export function parseDetailsQuery(params: URLSearchParams): DetailsQuery {
  let ids: number[] | null = null;
  const rawIds = params.get("ids");
  if (rawIds !== null) {
    const parts = rawIds.split(",").map((part) => part.trim());
    if (
      parts.length > DETAILS_MAX_IDS ||
      parts.some((part) => !/^[0-9]{1,16}$/.test(part))
    ) {
      return {
        ok: false,
        message: `ids must be up to ${DETAILS_MAX_IDS} whole numbers separated by commas.`,
      };
    }
    ids = [...new Set(parts.map(Number))].filter((id) => id >= 1);
    if (ids.length === 0) {
      return { ok: false, message: "ids must be whole numbers from 1." };
    }
  }
  const rawMissing = params.get("missing");
  if (rawMissing !== null && rawMissing !== "true" && rawMissing !== "false") {
    return { ok: false, message: "missing must be true or false." };
  }
  return { ok: true, ids, missing: rawMissing === "true" };
}

type Tagged = { slug: string; position: number };

/** One tag link row, as PostgREST embeds it (an object, or a one item array). */
type Embedded<K extends string> = Partial<Record<K, Tagged | Tagged[] | null>>;

/** A `games` row with its three tag groups embedded. */
export type DetailsRow = {
  id: number;
  name: string;
  name_zh: string | null;
  description: string | null;
  description_zh: string | null;
  players_min: number | null;
  players_max: number | null;
  play_time_min: number | null;
  play_time_max: number | null;
  cover_path: string | null;
  reviewed_at: string | null;
  source_provider: string | null;
  source_id: string | null;
  bgg_id: number | null;
  bgg_rank: number | null;
  game_feels: Embedded<"feels">[] | null;
  game_themes: Embedded<"themes">[] | null;
  game_mechanics: Embedded<"mechanics">[] | null;
};

export type GameDetails = {
  game_id: number;
  name: string;
  name_zh: string | null;
  description: string | null;
  description_zh: string | null;
  players_min: number | null;
  players_max: number | null;
  play_time_min: number | null;
  play_time_max: number | null;
  feels: string[];
  themes: string[];
  mechanics: string[];
  has_cover: boolean;
  reviewed: boolean;
  bgg_id: number | null;
  bgg_rank: number | null;
};

/** Slugs of one group in the list's position order. */
function slugs<K extends string>(
  links: Embedded<K>[] | null,
  key: K,
): string[] {
  const tags: Tagged[] = [];
  for (const link of links ?? []) {
    const value = link[key];
    if (Array.isArray(value)) tags.push(...value);
    else if (value) tags.push(value);
  }
  return tags
    .sort((a, b) => a.position - b.position || a.slug.localeCompare(b.slug))
    .map((tag) => tag.slug);
}

export function shapeDetails(row: DetailsRow): GameDetails {
  const linked =
    row.source_provider === "bgg" &&
    row.source_id !== null &&
    /^[0-9]+$/.test(row.source_id);
  return {
    game_id: row.id,
    name: row.name,
    name_zh: row.name_zh,
    description: row.description,
    description_zh: row.description_zh,
    players_min: row.players_min,
    players_max: row.players_max,
    play_time_min: row.play_time_min,
    play_time_max: row.play_time_max,
    feels: slugs(row.game_feels, "feels"),
    themes: slugs(row.game_themes, "themes"),
    mechanics: slugs(row.game_mechanics, "mechanics"),
    has_cover: row.cover_path !== null,
    reviewed: row.reviewed_at !== null,
    bgg_id:
      row.bgg_id ??
      (linked && row.source_id !== null ? Number(row.source_id) : null),
    bgg_rank: row.bgg_rank,
  };
}

/** A game with a gap: a missing detail, no feel, no mechanic, or no cover. */
export function hasGap(game: GameDetails): boolean {
  return (
    game.name_zh === null ||
    game.description === null ||
    game.description_zh === null ||
    game.players_min === null ||
    game.players_max === null ||
    game.play_time_min === null ||
    game.play_time_max === null ||
    game.feels.length === 0 ||
    game.mechanics.length === 0 ||
    !game.has_cover
  );
}

/** Rows to the answer: shaped, ordered by id, and filtered by the gap rule. */
export function buildDetails(
  rows: readonly DetailsRow[],
  missing: boolean,
): GameDetails[] {
  const games = rows.map(shapeDetails).sort((a, b) => a.game_id - b.game_id);
  return missing ? games.filter(hasGap) : games;
}
