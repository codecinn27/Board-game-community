import { countryName } from "./countries";

export type StoredLocation = {
  country: string | null;
  state: string | null;
};

/**
 * "Penang, Malaysia" or just "Singapore", in the page language. Always run on
 * the server (spec 0019, AC-8). `stateName` is the translated state name; with
 * none, a Malaysian location falls back to the country alone. No country, no
 * text.
 */
export function formatLocation(
  location: StoredLocation,
  locale: string,
  stateName?: string,
): string | null {
  if (!location.country) return null;
  const country = countryName(location.country, locale);
  if (location.country === "MY" && location.state && stateName) {
    return `${stateName}, ${country}`;
  }
  return country;
}
