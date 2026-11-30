// The `q` and `shown` query values of the community page (spec 0016, AC-11).

export const MEMBER_PAGE_SIZE = 50;
export const MEMBER_MAX_SHOWN = 500;
const SEARCH_MAX = 100;

type Value = string | string[] | undefined;

function first(value: Value): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function parseMemberSearch(value: Value): string {
  return (first(value) ?? "").trim().slice(0, SEARCH_MAX);
}

/** Clamped to 50 to 500. */
export function parseMemberShown(value: Value): number {
  const shown = Number(first(value));
  if (!Number.isInteger(shown)) return MEMBER_PAGE_SIZE;
  return Math.min(Math.max(shown, MEMBER_PAGE_SIZE), MEMBER_MAX_SHOWN);
}
