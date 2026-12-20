// Shelf search and filters (spec 0021). Pure, with no server imports: the
// client filter imports this, and so do the loader and the tests.

/** The duration slider, in minutes (AC-6). */
export const TIME_MAX = 300;
export const TIME_STEP = 15;

/** `[from, to]`. A `to` of `TIME_MAX` means no upper limit. */
export type TimeRange = readonly [number, number];

/** The whole slider is no filter, so it is held as null. */
export function timeRange(from: number, to: number): TimeRange | null {
  return from <= 0 && to >= TIME_MAX ? null : [from, to];
}

/** `[from, to]` players. */
export type PlayerRange = readonly [number, number];

/** The whole slider, 1 to `end`, is no filter, so it is held as null. */
export function playerRange(
  from: number,
  to: number,
  end: number,
): PlayerRange | null {
  return from <= 1 && to >= end ? null : [from, to];
}

export const CATEGORY_GROUPS = ["feels", "themes", "mechanics"] as const;
export type CategoryGroup = (typeof CATEGORY_GROUPS)[number];

/** What filtering needs to know about one game. */
export type SearchRecord = {
  id: number;
  /** English and Chinese names, already through `normalizeSearch`. */
  names: string[];
  ownerIds: string[];
  playersMin: number | null;
  playersMax: number | null;
  playTimeMin: number | null;
  playTimeMax: number | null;
  feels: string[];
  themes: string[];
  mechanics: string[];
};

export type FilterChoice = { slug: string; label: string };
export type FilterChoices = Record<CategoryGroup, FilterChoice[]>;

export type FilterOwner = {
  memberId: string;
  name: string;
  gameCount: number;
  /** "Penang, Malaysia": only for a signed in viewer (spec 0019, AC-9). */
  location?: string | null;
};

export type Picks = {
  /** The search text as typed. */
  q: string;
  /** Named owners. When any are picked they win over `allGames`. */
  owners: string[];
  /**
   * With no named owner: false is the "All owners" default (only games with
   * at least one owner), true is every game, `games=all` (AC-19, AC-20).
   */
  allGames: boolean;
  players: PlayerRange | null;
  time: TimeRange | null;
  feels: string[];
  themes: string[];
  mechanics: string[];
};

/** The default: "All owners" on, no search, no other pick (AC-22). */
export const EMPTY_PICKS: Picks = {
  q: "",
  owners: [],
  allGames: false,
  players: null,
  time: null,
  feels: [],
  themes: [],
  mechanics: [],
};

/** The values the shelf knows, each list in the order the panel shows it. */
export type KnownValues = {
  owners: string[];
  feels: string[];
  themes: string[];
  mechanics: string[];
};

export function knownValues(
  owners: FilterOwner[],
  choices: FilterChoices,
): KnownValues {
  return {
    owners: owners.map((o) => o.memberId),
    feels: choices.feels.map((c) => c.slug),
    themes: choices.themes.map((c) => c.slug),
    mechanics: choices.mechanics.map((c) => c.slug),
  };
}

export const QUERY_MAX = 100;

/** The first 100 characters, counted as code points. */
export function capQuery(text: string): string {
  return Array.from(text).slice(0, QUERY_MAX).join("");
}

/**
 * Full width forms folded, lowercased, with punctuation, symbols, and spaces
 * dropped (AC-2). Not the rule behind `games.name_normalized`: leave
 * `normalizeName` in `batch.ts` as it is.
 */
export function normalizeSearch(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\p{P}\p{S}\p{Z}\s]/gu, "");
}

function overlaps(min: number, max: number, [from, to]: TimeRange): boolean {
  return (to >= TIME_MAX || min <= to) && max >= from;
}

function hasAny(picked: string[], has: string[]): boolean {
  return picked.length === 0 || picked.some((value) => has.includes(value));
}

function matches(record: SearchRecord, picks: Picks, needle: string): boolean {
  if (needle !== "" && !record.names.some((name) => name.includes(needle))) {
    return false;
  }
  if (picks.owners.length > 0) {
    if (!hasAny(picks.owners, record.ownerIds)) return false;
  } else if (!picks.allGames && record.ownerIds.length === 0) {
    // The "All owners" default: owned games only (AC-19).
    return false;
  }
  if (picks.players !== null) {
    const { playersMin: min, playersMax: max } = record;
    if (min === null || max === null) return false;
    // Any overlap: the game works for at least one number in the range.
    const [from, to] = picks.players;
    if (min > to || max < from) return false;
  }
  if (picks.time !== null) {
    const { playTimeMin: min, playTimeMax: max } = record;
    if (min === null || max === null) return false;
    if (!overlaps(min, max, picks.time)) return false;
  }
  // Any within a group, all across groups (AC-8).
  return CATEGORY_GROUPS.every((group) => hasAny(picks[group], record[group]));
}

/** The ids of the games that pass the search and every filter (AC-9). */
export function matchingIds(
  records: SearchRecord[],
  picks: Picks,
): Set<number> {
  const needle = normalizeSearch(picks.q);
  return new Set(
    records.filter((r) => matches(r, picks, needle)).map((r) => r.id),
  );
}

/**
 * The number on the Filters button (AC-11). The search text counts nothing,
 * and neither does the "All owners" default or `games=all` (AC-22).
 */
export function pickCount(picks: Picks): number {
  return (
    picks.owners.length +
    (picks.players === null ? 0 : 1) +
    (picks.time === null ? 0 : 1) +
    picks.feels.length +
    picks.themes.length +
    picks.mechanics.length
  );
}

/** The "All owners" default is on: no named owner and not every game. */
export function isOwnedOnly(picks: Picks): boolean {
  return picks.owners.length === 0 && !picks.allGames;
}

/** Search empty, no picks, "All owners" on: Clear all hides (AC-22). */
export function isDefault(picks: Picks): boolean {
  return (
    isOwnedOnly(picks) &&
    pickCount(picks) === 0 &&
    normalizeSearch(picks.q) === ""
  );
}

/**
 * Some games may be hidden, so the count reads "X of N games". True while
 * the default is on (AC-12, AC-22); false only for every game, no search.
 */
export function isFiltering(picks: Picks): boolean {
  return (
    !picks.allGames || pickCount(picks) > 0 || normalizeSearch(picks.q) !== ""
  );
}

/**
 * The picks with these named owners. Picking one replaces "All owners";
 * removing the last shows every game, since an empty box is no owner filter
 * (AC-20).
 */
export function withOwners(picks: Picks, owners: string[]): Picks {
  return { ...picks, owners, allGames: owners.length === 0 };
}

/** How many games have at least one owner: the "All owners" row (AC-21). */
export function ownedCount(records: SearchRecord[]): number {
  return records.filter((r) => r.ownerIds.length > 0).length;
}

/** The upper end of the players slider: at least 1. */
export function maxPlayers(records: SearchRecord[]): number {
  return records.reduce((max, r) => Math.max(max, r.playersMax ?? 0), 1);
}

/** `list` with `value` added or removed, in the order `order` shows them. */
export function toggleValue<T extends string>(
  list: T[],
  value: T,
  order: readonly T[],
): T[] {
  const next = list.includes(value)
    ? list.filter((v) => v !== value)
    : [...list, value];
  return order.filter((v) => next.includes(v));
}

const PARAMS = [
  "q",
  "owner",
  "games",
  "players",
  "time",
  "feel",
  "theme",
  "mechanic",
] as const;

/** Next's `searchParams` object as `URLSearchParams`, repeats kept. */
export function toSearchParams(source: {
  [key: string]: string | string[] | undefined;
}): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(source)) {
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item !== undefined) params.append(key, item);
    }
  }
  return params;
}

/** A parameter given exactly once; a repeated one is ignored. */
function single(params: URLSearchParams, key: string): string | null {
  const all = params.getAll(key);
  return all.length === 1 ? (all[0] ?? null) : null;
}

function listOf<T extends string>(
  params: URLSearchParams,
  key: string,
  known: readonly T[],
): T[] {
  const given = new Set(single(params, key)?.split(",") ?? []);
  return known.filter((value) => given.has(value));
}

/** `3-5`, from 1 up; anything else is ignored. */
function playersOf(value: string | null): PlayerRange | null {
  const match = value?.match(/^([0-9]{1,3})-([0-9]{1,3})$/);
  if (!match) return null;
  const from = Number(match[1]);
  const to = Number(match[2]);
  return from >= 1 && from <= to ? [from, to] : null;
}

/** `30-90`, on the slider's steps; anything else is ignored. */
function timeOf(value: string | null): TimeRange | null {
  const match = value?.match(/^([0-9]{1,3})-([0-9]{1,3})$/);
  if (!match) return null;
  const from = Number(match[1]);
  const to = Number(match[2]);
  const onStep = from % TIME_STEP === 0 && to % TIME_STEP === 0;
  return onStep && from <= to && to <= TIME_MAX ? timeRange(from, to) : null;
}

/** The picks an address asks for; unknown and invalid values are ignored (AC-14). */
export function parsePicks(params: URLSearchParams, known: KnownValues): Picks {
  const owners = listOf(params, "owner", known.owners);
  return {
    q: capQuery(single(params, "q") ?? ""),
    owners,
    // Only exactly `all`, and only with no named owner (AC-24).
    allGames: owners.length === 0 && single(params, "games") === "all",
    players: playersOf(single(params, "players")),
    time: timeOf(single(params, "time")),
    feels: listOf(params, "feel", known.feels),
    themes: listOf(params, "theme", known.themes),
    mechanics: listOf(params, "mechanic", known.mechanics),
  };
}

/**
 * The query string (no `?`) for these picks: the shelf's own parameters in a
 * fixed order, then any others `current` already had.
 */
export function writeQuery(current: string, picks: Picks): string {
  const values: Record<(typeof PARAMS)[number], string> = {
    q: normalizeSearch(picks.q) === "" ? "" : capQuery(picks.q),
    owner: picks.owners.join(","),
    games: picks.owners.length === 0 && picks.allGames ? "all" : "",
    players: picks.players === null ? "" : picks.players.join("-"),
    time: picks.time === null ? "" : picks.time.join("-"),
    feel: picks.feels.join(","),
    theme: picks.themes.join(","),
    mechanic: picks.mechanics.join(","),
  };

  const next = new URLSearchParams();
  for (const key of PARAMS) {
    if (values[key] !== "") next.append(key, values[key]);
  }
  for (const [key, value] of new URLSearchParams(current)) {
    if (!(PARAMS as readonly string[]).includes(key)) next.append(key, value);
  }
  return next.toString();
}
