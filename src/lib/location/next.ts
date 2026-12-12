import { safeNext } from "@/lib/auth/safe-next";

/**
 * Where to go once the location step is done. `next` still goes through
 * `safeNext`, and one that points back at the step itself becomes `/`, so the
 * step can never send a member to itself (spec 0019, AC-4).
 */
export function afterLocationNext(next: string | null | undefined): string {
  const safe = safeNext(next);
  const path = safe.split(/[?#]/)[0] ?? "";
  return path.replace(/\/+$/, "") === "/location" ? "/" : safe;
}

/** The step's address for a request that was turned away: `/location?next=…`. */
export function locationStepHref(next: string): {
  pathname: "/location";
  query: Record<string, string>;
} {
  const target = afterLocationNext(next);
  return {
    pathname: "/location",
    query: target === "/" ? {} : { next: target },
  };
}
