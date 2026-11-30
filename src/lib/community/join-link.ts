// The join link (spec 0016, AC-5). The code sits after `#`, so browsers never
// send it to the server or its logs.

const KEY = "invite";

/** `site` has no trailing slash. */
export function joinLink(site: string, locale: string, code: string): string {
  return `${site}/${locale}/sign-in?mode=register#${KEY}=${encodeURIComponent(code)}`;
}

/** The code in `#invite=...`, or null. */
export function inviteFromHash(hash: string): string | null {
  const value = new URLSearchParams(hash.replace(/^#/, "")).get(KEY);
  return value === null || value === "" ? null : value;
}
