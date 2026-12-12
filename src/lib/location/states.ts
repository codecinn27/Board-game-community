// Malaysia's 13 states and 3 federal territories (spec 0019). The keys match
// the check constraint on `profiles.location_state`.

export const MALAYSIA = "MY";

export const STATE_KEYS = [
  "johor",
  "kedah",
  "kelantan",
  "melaka",
  "negeri-sembilan",
  "pahang",
  "penang",
  "perak",
  "perlis",
  "sabah",
  "sarawak",
  "selangor",
  "terengganu",
] as const;

export const TERRITORY_KEYS = ["kuala-lumpur", "labuan", "putrajaya"] as const;

export type StateKey =
  (typeof STATE_KEYS)[number] | (typeof TERRITORY_KEYS)[number];

const ALL_KEYS: readonly string[] = [...STATE_KEYS, ...TERRITORY_KEYS];

export function isStateKey(value: string): value is StateKey {
  return ALL_KEYS.includes(value);
}

/** Other names people type, searched along with the real name. */
export const STATE_ALIASES: Partial<Record<StateKey, readonly string[]>> = {
  "kuala-lumpur": ["kl"],
  penang: ["pulau pinang"],
  melaka: ["malacca"],
  "negeri-sembilan": ["n9"],
};

/** The English names, used for search on every page language. */
export const STATE_ENGLISH_NAMES: Record<StateKey, string> = {
  johor: "Johor",
  kedah: "Kedah",
  kelantan: "Kelantan",
  melaka: "Melaka",
  "negeri-sembilan": "Negeri Sembilan",
  pahang: "Pahang",
  penang: "Penang",
  perak: "Perak",
  perlis: "Perlis",
  sabah: "Sabah",
  sarawak: "Sarawak",
  selangor: "Selangor",
  terengganu: "Terengganu",
  "kuala-lumpur": "Kuala Lumpur",
  labuan: "Labuan",
  putrajaya: "Putrajaya",
};
