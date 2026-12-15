// Which BGG ranks the shelf cards and the game sheet show (spec 0007, AC-23, and
// spec 0008, AC-23). Pure, so the server reads and the browser share it.

/** A rank above this is not shown. */
export const BGG_RANK_SHOWN_MAX = 1000;

/** The rank to show, or null for no rank, a rank below 1, or one above 1000. */
export function shownRank(rank: number | null | undefined): number | null {
  if (rank === null || rank === undefined) return null;
  if (!Number.isInteger(rank) || rank < 1 || rank > BGG_RANK_SHOWN_MAX) {
    return null;
  }
  return rank;
}
