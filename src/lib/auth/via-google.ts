/**
 * `?via=google` remembers that a refused person started with Google (spec 0015,
 * AC-15). It only changes what the page shows, never what it allows. Kept apart
 * from `google.ts` so the browser can import it without `node:crypto`.
 */
export const VIA_GOOGLE = "google";
