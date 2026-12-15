// Pure, no server imports: the client list imports this (spec 0024, AC-5).

export const TOP_LAYOUTS = ["list", "grid"] as const;
export type TopLayout = (typeof TOP_LAYOUTS)[number];

export const TOP_LAYOUT_COOKIE = "top-1000-layout";

const ONE_YEAR = 60 * 60 * 24 * 365;

/** Unknown, missing, or differently cased values give "list". */
export function parseTopLayout(value: string | undefined): TopLayout {
  return value === "grid" ? "grid" : "list";
}

/** The `document.cookie` string that saves a layout for a year, site wide. */
export function topLayoutCookie(layout: TopLayout): string {
  return `${TOP_LAYOUT_COOKIE}=${layout}; Path=/; Max-Age=${ONE_YEAR}; SameSite=Lax`;
}

/** Reads the layout out of a `document.cookie` string. */
export function layoutFromCookies(cookies: string): TopLayout {
  for (const part of cookies.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === TOP_LAYOUT_COOKIE) return parseTopLayout(rest.join("="));
  }
  return "list";
}
