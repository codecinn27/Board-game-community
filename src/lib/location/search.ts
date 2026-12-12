import { otherCountries } from "./countries";
import {
  MALAYSIA,
  STATE_ALIASES,
  STATE_ENGLISH_NAMES,
  STATE_KEYS,
  TERRITORY_KEYS,
  type StateKey,
} from "./states";

export type OptionGroup = "states" | "territories" | "countries";

/** One row of the picker. `country` and `state` are what the form posts. */
export type LocationOption = {
  id: string;
  group: OptionGroup;
  country: string;
  state: StateKey | null;
  label: string;
  /** Lower case text the search looks in. */
  haystack: string;
};

function haystackOf(...parts: (string | undefined)[]): string {
  return parts
    .filter((part): part is string => Boolean(part))
    .join(" ")
    .toLowerCase();
}

/**
 * Every row of the picker in order: the 13 states, the 3 territories, then all
 * other countries A to Z. `stateName` gives a state's name in the page
 * language; the search also matches the English name and the aliases.
 */
export function buildOptions(
  locale: string,
  stateName: (key: StateKey) => string,
): LocationOption[] {
  const stateOption = (key: StateKey, group: OptionGroup): LocationOption => ({
    id: `${MALAYSIA}:${key}`,
    group,
    country: MALAYSIA,
    state: key,
    label: stateName(key),
    haystack: haystackOf(
      stateName(key),
      STATE_ENGLISH_NAMES[key],
      "malaysia",
      ...(STATE_ALIASES[key] ?? []),
    ),
  });
  const countries = otherCountries(locale).map(
    ({ code, name }): LocationOption => ({
      id: code,
      group: "countries",
      country: code,
      state: null,
      label: name,
      haystack: haystackOf(name, englishName(code)),
    }),
  );
  return [
    ...STATE_KEYS.map((key) => stateOption(key, "states")),
    ...TERRITORY_KEYS.map((key) => stateOption(key, "territories")),
    ...countries,
  ];
}

function englishName(code: string): string | undefined {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code);
  } catch {
    return undefined;
  }
}

/** The rows whose text contains the query, ignoring capitals. */
export function filterOptions(
  options: readonly LocationOption[],
  query: string,
): LocationOption[] {
  const needle = query.trim().toLowerCase();
  if (needle === "") return [...options];
  return options.filter((option) => option.haystack.includes(needle));
}

/** The row for a stored location, to show as the picker's current value. */
export function findOption(
  options: readonly LocationOption[],
  country: string | null,
  state: string | null,
): LocationOption | undefined {
  if (!country) return undefined;
  return options.find(
    (option) => option.country === country && option.state === (state ?? null),
  );
}
