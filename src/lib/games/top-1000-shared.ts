// What the Top 1000 page shares between the server read and the browser list
// (spec 0024). Pure: no server imports, so client code may import it at run time.

/** Rows in one block, and the most rows the page ever shows. */
export const TOP_BLOCK_SIZE = 50;
export const TOP_MAX = 1000;

/** A saved list older than this is ignored (AC-8). */
export const TOP_RESTORE_MS = 5 * 60 * 1000;

/** The block offsets the page reads: 0, 50, 100, and so on up to 950. */
export const TOP_OFFSETS: readonly number[] = Array.from(
  { length: TOP_MAX / TOP_BLOCK_SIZE },
  (_, index) => index * TOP_BLOCK_SIZE,
);

/** A real block offset, and nothing else (50.5, NaN, "50", 1000 and -50 all fail). */
export function isTopOffset(value: unknown): value is number {
  return typeof value === "number" && TOP_OFFSETS.includes(value);
}

export type TopGame = {
  id: number;
  /** BGG's own rank, not the row position. */
  rank: number;
  name: string;
  /** The English name under a Chinese one on `/zh`; null otherwise. */
  subName: string | null;
  coverPath: string | null;
  coverTint: string | null;
  playersMin: number | null;
  playersMax: number | null;
  playTimeMin: number | null;
  playTimeMax: number | null;
  ownerCount: number;
  /** Not drawn on the row; the sheet preview uses it. */
  avgRecommendation: number | null;
};

export type TopBlock = { games: TopGame[]; hasMore: boolean };
