import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { type Locale } from "@/i18n/routing";
import { createClient } from "@/lib/supabase/server";
import { formatLocation } from "./format";
import { isStateKey } from "./states";

/**
 * "Penang, Malaysia" or "Singapore" for each member id that has a location,
 * in the page language (spec 0019, AC-9). It uses the signed in member's own
 * session, so a visitor gets an empty answer and the database refuses the
 * columns anyway. A failed read also answers empty: owner lists never break
 * because of a location (AC-13).
 *
 * Never call it from a `"use cache"` read: a location is for signed in eyes.
 * No `server-only` marker: the sheet store imports the action that calls this,
 * the same as `getGameDetail`; the cookie client inside only runs on a server.
 */
export async function getMemberLocations(
  memberIds: string[],
  locale: Locale,
): Promise<Record<string, string>> {
  if (memberIds.length === 0) return {};
  try {
    // getClaims() reads the clock; this is request time work (see viewer.ts).
    await connection();
    const supabase = await createClient();
    const { data: claims } = await supabase.auth.getClaims();
    if (!claims?.claims.sub) return {};

    const { data, error } = await supabase
      .from("profiles")
      .select("id, location_country, location_state")
      .in("id", memberIds);
    if (error || !data) return {};

    const tStates = await getTranslations({
      locale,
      namespace: "location.states",
    });
    const places: Record<string, string> = {};
    for (const row of data) {
      const state = row.location_state;
      const text = formatLocation(
        { country: row.location_country, state },
        locale,
        state && isStateKey(state) ? tStates(state) : undefined,
      );
      if (text) places[row.id] = text;
    }
    return places;
  } catch {
    return {};
  }
}
