// Search and filters on the Review page (spec 0013, AC-39 to AC-45). Pure, with
// no server imports: the loader, the client filter, and the tests import it.
// The matching rules are the shelf's own (spec 0021), so a name, a player
// range, or a mechanic finds the same games on both pages.

import {
  EMPTY_PICKS,
  matchingIds,
  normalizeSearch,
  parsePicks,
  writeQuery,
  type PlayerRange,
  type SearchRecord,
} from "./shelf-filter";
import { type ReviewTab } from "./review-params";

/** The right end of the players slider, the same as the review editor's. */
export const REVIEW_PLAYERS_END = 20;

export type ReviewPicks = {
  /** The search text as typed. */
  q: string;
  players: PlayerRange | null;
  /** Mechanic slugs, in the order the panel shows them. */
  mechanics: string[];
};

export const EMPTY_REVIEW_PICKS: ReviewPicks = {
  q: "",
  players: null,
  mechanics: [],
};

/** What the search needs to know about one game on the open tab. */
export type ReviewSearchRow = {
  id: number;
  name: string;
  nameZh: string | null;
  playersMin: number | null;
  playersMax: number | null;
  mechanics: string[];
};

/**
 * The picks an address asks for, read with the shelf's rules: `q`, `players`
 * (`3-5`), and `mechanic` (comma separated slugs). Unknown slugs and invalid
 * values are ignored; the shelf's other parameters mean nothing here.
 */
export function parseReviewPicks(
  params: URLSearchParams,
  mechanics: readonly string[],
): ReviewPicks {
  const picks = parsePicks(params, {
    owners: [],
    feels: [],
    themes: [],
    mechanics: [...mechanics],
  });
  return { q: picks.q, players: picks.players, mechanics: picks.mechanics };
}

/** The number on the Filters button. The search text counts nothing. */
export function reviewPickCount(picks: ReviewPicks): number {
  return (picks.players === null ? 0 : 1) + picks.mechanics.length;
}

export function isReviewFiltering(picks: ReviewPicks): boolean {
  return reviewPickCount(picks) > 0 || normalizeSearch(picks.q) !== "";
}

/**
 * The ids of the games that pass the search and both filters, in the order
 * given. Names match in both languages, whatever the page shows.
 */
export function reviewMatchIds(
  rows: ReviewSearchRow[],
  picks: ReviewPicks,
): number[] {
  const records: SearchRecord[] = rows.map((row) => ({
    id: row.id,
    names: [row.name, row.nameZh ?? ""]
      .map(normalizeSearch)
      .filter((name) => name !== ""),
    ownerIds: [],
    playersMin: row.playersMin,
    playersMax: row.playersMax,
    playTimeMin: null,
    playTimeMax: null,
    feels: [],
    themes: [],
    mechanics: row.mechanics,
  }));
  // Review rows carry no owners, so the shelf's "All owners" default is off.
  const matched = matchingIds(records, {
    ...EMPTY_PICKS,
    allGames: true,
    ...picks,
  });
  return rows.filter((row) => matched.has(row.id)).map((row) => row.id);
}

/**
 * The Review address for a tab and these picks, as a query object for the
 * `Link` and router from `@/i18n/navigation`. `shown` is left out, so a new
 * search starts at the first page again; pass it for Show more.
 */
export function reviewHref(
  tab: ReviewTab,
  picks: ReviewPicks,
  shown?: number,
): { pathname: "/admin/review"; query: Record<string, string> } {
  const query: Record<string, string> = {};
  if (tab === "done") query.tab = tab;
  const params = new URLSearchParams(
    writeQuery("", { ...EMPTY_PICKS, ...picks }),
  );
  for (const [key, value] of params) query[key] = value;
  if (shown !== undefined) query.shown = String(shown);
  return { pathname: "/admin/review", query };
}
