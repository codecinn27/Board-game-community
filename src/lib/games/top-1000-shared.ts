// What the Top 1000 page shares between the server read and the browser list
// (spec 0024, pages from spec 0025). Pure: no server imports, so client code
// may import it at run time.

/** Ranks per page, the highest rank shown, and so the number of pages. */
export const TOP_PAGE_SIZE = 100;
export const TOP_MAX = 1000;
export const TOP_PAGES = TOP_MAX / TOP_PAGE_SIZE;

/** A saved list older than this is ignored (spec 0024, AC-8). */
export const TOP_RESTORE_MS = 5 * 60 * 1000;

/** A real page number, 1 to 10, and nothing else (2.5, NaN, "2", 0 and 11 all fail). */
export function isTopPage(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= TOP_PAGES
  );
}

/** The `?page=` value to a page: anything missing, odd, or out of range is page 1. */
export function parseTopPage(value: string | null | undefined): number {
  if (value === null || value === undefined || !/^[1-9][0-9]?$/.test(value)) {
    return 1;
  }
  const page = Number(value);
  return isTopPage(page) ? page : 1;
}

/** The ranks a page holds: page 3 is 201 to 300. */
export function topPageRanks(page: number): { first: number; last: number } {
  return { first: (page - 1) * TOP_PAGE_SIZE + 1, last: page * TOP_PAGE_SIZE };
}

/** The ranks as a label: "201–300". */
export function topPageRange(page: number): string {
  const { first, last } = topPageRanks(page);
  return `${first}–${last}`;
}

/** The page's address from the current query: page 1 drops `page`, keeping other params. */
export function topPageSearch(search: string, page: number): string {
  const params = new URLSearchParams(search);
  if (page === 1) params.delete("page");
  else params.set("page", String(page));
  const query = params.toString();
  return query === "" ? "" : `?${query}`;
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

/** One page of ranked games, in the viewer's language. */
export type TopPage = { page: number; games: TopGame[] };
