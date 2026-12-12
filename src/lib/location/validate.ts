import { isCountryCode } from "./countries";
import { isStateKey, MALAYSIA, type StateKey } from "./states";

/** A member's location: a Malaysian state, or just a country elsewhere. */
export type Location =
  { country: "MY"; state: StateKey } | { country: string; state: null };

export type LocationCode = "locationRequired" | "locationInvalid";

/**
 * Turns the two picker fields into a location, or the error code to show.
 * Used by every action, so the form, `/me` and the step agree with the
 * database check (spec 0019, AC-1).
 */
export function checkLocation(
  countryRaw: string,
  stateRaw: string,
): { value: Location; error?: undefined } | { error: LocationCode } {
  const country = countryRaw.trim();
  const state = stateRaw.trim();
  if (country === "") return { error: "locationRequired" };
  if (!isCountryCode(country)) return { error: "locationInvalid" };
  if (country === MALAYSIA) {
    if (state === "") return { error: "locationRequired" };
    if (!isStateKey(state)) return { error: "locationInvalid" };
    return { value: { country: MALAYSIA, state } };
  }
  if (state !== "") return { error: "locationInvalid" };
  return { value: { country, state: null } };
}
