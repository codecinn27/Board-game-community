import { TOP_MAX, TOP_RESTORE_MS, type TopGame } from "./top-1000-shared";
import { type TopLayout } from "./top-1000-layout";

// What the Top 1000 list keeps in `sessionStorage` so Back returns to the same
// row (spec 0024, AC-8). Pure: the caller does the reading and writing.

export type TopSave = {
  savedAt: number;
  games: TopGame[];
  hasMore: boolean;
  /** The offset of the next block: 50, 100, and so on up to 1000. */
  nextOffset: number;
  layout: TopLayout;
  scrollY: number;
};

export const topSaveKey = (locale: string) => `top-1000:${locale}`;

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);
const isTextOrNull = (value: unknown): value is string | null =>
  value === null || typeof value === "string";
const isNumberOrNull = (value: unknown): value is number | null =>
  value === null || isNumber(value);

function isTopGame(value: unknown): value is TopGame {
  if (typeof value !== "object" || value === null) return false;
  const g = value as Record<string, unknown>;
  return (
    isNumber(g.id) &&
    isNumber(g.rank) &&
    typeof g.name === "string" &&
    isTextOrNull(g.subName) &&
    isTextOrNull(g.coverPath) &&
    isTextOrNull(g.coverTint) &&
    isNumberOrNull(g.playersMin) &&
    isNumberOrNull(g.playersMax) &&
    isNumberOrNull(g.playTimeMin) &&
    isNumberOrNull(g.playTimeMax) &&
    isNumber(g.ownerCount) &&
    isNumberOrNull(g.avgRecommendation)
  );
}

/** A save as a string. */
export function serializeTopSave(save: TopSave): string {
  return JSON.stringify(save);
}

/**
 * The save to restore, or null when it is missing, unreadable, or older than
 * 5 minutes (then the page starts again at the first block).
 */
export function parseTopSave(raw: string | null, now: number): TopSave | null {
  if (raw === null) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null) return null;
  const s = value as Record<string, unknown>;
  if (!isNumber(s.savedAt) || now - s.savedAt >= TOP_RESTORE_MS) return null;
  if (s.savedAt > now) return null;
  if (
    !Array.isArray(s.games) ||
    s.games.length === 0 ||
    s.games.length > TOP_MAX ||
    !s.games.every(isTopGame)
  ) {
    return null;
  }
  if (typeof s.hasMore !== "boolean") return null;
  if (!isNumber(s.nextOffset) || s.nextOffset % 50 !== 0) return null;
  if (s.nextOffset < 50 || s.nextOffset > TOP_MAX) return null;
  if (s.layout !== "list" && s.layout !== "grid") return null;
  if (!isNumber(s.scrollY) || s.scrollY < 0) return null;
  return {
    savedAt: s.savedAt,
    games: s.games,
    hasMore: s.hasMore,
    nextOffset: s.nextOffset,
    layout: s.layout,
    scrollY: s.scrollY,
  };
}
