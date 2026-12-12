import "server-only";

import { type createClient } from "@/lib/supabase/server";
import { afterLocationNext, locationStepHref } from "./next";
import { needsLocation } from "./rules";

type Client = Awaited<ReturnType<typeof createClient>>;

export type Destination = {
  pathname: string;
  query?: Record<string, string>;
};

/**
 * Where a member lands right after signing in (spec 0019, AC-4): the "Where
 * are you?" step when they still have no location, else `next`. A failed
 * read, or a missing profile, goes to `next`, so a database hiccup never
 * blocks a sign in (AC-13). `client` already holds the new session.
 */
export async function signInDestination(
  client: Client,
  userId: string | null | undefined,
  next: string,
): Promise<Destination> {
  const target = afterLocationNext(next);
  if (!userId) return { pathname: target };
  try {
    const { data, error } = await client
      .from("profiles")
      .select("status, location_country")
      .eq("id", userId)
      .maybeSingle();
    if (error || !data) return { pathname: target };
    if (!needsLocation(data.status, data.location_country)) {
      return { pathname: target };
    }
    const step = locationStepHref(target);
    return { pathname: step.pathname, query: step.query };
  } catch {
    return { pathname: target };
  }
}
