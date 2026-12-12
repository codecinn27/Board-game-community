/**
 * The one definition of "this member must be asked where they live" (spec
 * 0019). The proxy, the sign in landing, the `/location` page and the Own
 * actions all call it, so they always agree.
 */
export function needsLocation(
  status: string | null | undefined,
  country: string | null | undefined,
): boolean {
  return status === "active" && (country === null || country === undefined);
}
