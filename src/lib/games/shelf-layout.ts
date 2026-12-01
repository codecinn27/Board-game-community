// Pure, no server imports: the client picker imports this (spec 0007, AC-19).

/** In picker order. */
export const SHELF_LAYOUTS = ["grid", "compact", "list", "covers"] as const;
export type ShelfLayout = (typeof SHELF_LAYOUTS)[number];

export const SHELF_LAYOUT_COOKIE = "shelf-layout";

const ONE_YEAR = 60 * 60 * 24 * 365;

function isShelfLayout(value: string): value is ShelfLayout {
  return (SHELF_LAYOUTS as readonly string[]).includes(value);
}

/** Unknown, missing, or differently cased values give "grid". */
export function parseShelfLayout(value: string | undefined): ShelfLayout {
  return value !== undefined && isShelfLayout(value) ? value : "grid";
}

/** The `document.cookie` string that saves a layout for a year, site wide. */
export function shelfLayoutCookie(layout: ShelfLayout): string {
  return `${SHELF_LAYOUT_COOKIE}=${layout}; Path=/; Max-Age=${ONE_YEAR}; SameSite=Lax`;
}
