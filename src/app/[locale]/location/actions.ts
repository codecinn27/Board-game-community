"use server";

import { goTo, localeOf } from "@/lib/auth/actions-support";
import { type FormState } from "@/lib/auth/state";
import { field } from "@/lib/auth/validation";
import { afterLocationNext } from "@/lib/location/next";
import { checkLocation } from "@/lib/location/validate";
import { createClient } from "@/lib/supabase/server";

/**
 * Saves the member's own location (spec 0019). `mode` `step` is the "Where are
 * you?" page and goes on to `next`; `me` is the profile section and answers
 * `ok`. Nothing cached holds a location, so no cache is refreshed.
 */
export async function saveLocation(
  _previous: FormState,
  data: FormData,
): Promise<FormState> {
  const values = {
    locationCountry: field(data, "locationCountry"),
    locationState: field(data, "locationState"),
  };
  const checked = checkLocation(values.locationCountry, values.locationState);
  if (checked.error) {
    return { fields: { location: checked.error }, values };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const id = claims?.claims.sub;
  if (!id) return { error: "generic", values };

  // Both columns go in one update, so moving from Penang to Singapore clears
  // the state at the same moment. Row level security allows this only for the
  // member's own row, and only while they are active; a refused write updates
  // no row.
  const { data: rows, error } = await supabase
    .from("profiles")
    .update({
      location_country: checked.value.country,
      location_state: checked.value.state,
    })
    .eq("id", id)
    .select("id");
  if (error || !rows || rows.length === 0) return { error: "generic", values };

  if (field(data, "mode") === "step") {
    return goTo(localeOf(data), afterLocationNext(field(data, "next")));
  }
  return { ok: true, values };
}
