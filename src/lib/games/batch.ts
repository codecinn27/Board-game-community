// The batch add request parser (spec 0020, AC-2, AC-3, AC-8, AC-10). Pure: no
// database, no network. Every field and cover check runs here, before any lookup,
// so a game that fails them changes nothing. The rules are the Add form's rules
// (`validateNewGame`), plus the Chinese text, categories, cover, and tint.

import {
  COVER_MAX_BYTES,
  coverKind,
  isTint,
  type CoverKind,
} from "./cover-image";
import {
  hasNameCharacter,
  validateNewGame,
  type NewGameErrorCode,
  type NewGameFieldKey,
} from "./new-game";

/** A body over this many bytes is refused (Vercel itself stops at 4.5 MB). */
export const BATCH_MAX_BYTES = 4_000_000;
export const BATCH_MAX_GAMES = 10;
export const EMAIL_MAX = 254;
export const NAME_ZH_MAX = 200;
export const DESCRIPTION_ZH_MAX = 4000;
export const CATEGORY_MAX = 30;
/** The largest value of a Postgres `integer` column. */
const INTEGER_MAX = 2_147_483_647;

export type BatchFieldError =
  | NewGameErrorCode
  | "nameZhLong"
  | "nameZhSymbols"
  | "descriptionZhLong"
  | "notWholeNumber"
  | "notString"
  | "tooManyCategories"
  | "gameIdRequired";

/** Field errors keyed by the request's snake_case field name. */
export type BatchFieldErrors = Partial<Record<string, BatchFieldError>>;

export type BatchCover = { bytes: Uint8Array; kind: CoverKind };

/** One game that passed every check, ready for `batch_add_game`. */
export type BatchGame = {
  name: string;
  nameZh: string | null;
  description: string | null;
  descriptionZh: string | null;
  playersMin: number | null;
  playersMax: number | null;
  playTimeMin: number | null;
  playTimeMax: number | null;
  feels: string[];
  themes: string[];
  mechanics: string[];
  cover: BatchCover | null;
  coverTint: string | null;
  bggId: number | null;
  bggRank: number | null;
  /** True when a tint was sent in a form other than `#rrggbb`. */
  tintIgnored: boolean;
};

export type ParsedGame =
  | { index: number; name: string; ok: true; game: BatchGame }
  | {
      index: number;
      name: string;
      ok: false;
      error: "invalid_fields";
      fields: BatchFieldErrors;
    }
  | { index: number; name: string; ok: false; error: "cover_invalid" };

export type BatchRequest = {
  email: string;
  dryRun: boolean;
  games: ParsedGame[];
};

export type BatchParse =
  | { ok: true; request: BatchRequest }
  | { ok: false; status: 413; error: "payload_too_large" }
  | { ok: false; status: 400; error: "invalid_request"; message: string };

const NUMBER_FIELDS: [string, NewGameFieldKey][] = [
  ["players_min", "playersMin"],
  ["players_max", "playersMax"],
  ["play_time_min", "playTimeMin"],
  ["play_time_max", "playTimeMax"],
];

const SNAKE: Record<NewGameFieldKey, string> = {
  name: "name",
  description: "description",
  playersMin: "players_min",
  playersMax: "players_max",
  playTimeMin: "play_time_min",
  playTimeMax: "play_time_max",
};

/** True when a `Content-Length` header already says the body is too big. */
export function contentLengthTooLarge(header: string | null): boolean {
  if (header === null) return false;
  const value = Number(header);
  return Number.isFinite(value) && value > BATCH_MAX_BYTES;
}

export function byteLength(text: string): number {
  // Every UTF-16 unit is at most 3 bytes, so short text skips the encode.
  if (text.length * 3 <= BATCH_MAX_BYTES) return text.length;
  return new TextEncoder().encode(text).byteLength;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function length(text: string): number {
  return Array.from(text).length;
}

/** Trimmed, at most 254 characters, one `@` with text on both sides. */
export function isBatchEmail(value: string): boolean {
  const text = value.trim();
  if (text === "" || length(text) > EMAIL_MAX) return false;
  const parts = text.split("@");
  return parts.length === 2 && parts[0] !== "" && parts[1] !== "";
}

/** The same rule as `games.name_normalized` for the dry run's in batch memory. */
export function normalizeName(text: string): string {
  return text.toLowerCase().replace(/[\p{P}\p{S}\s]/gu, "");
}

/** A text field: missing or null is "", a string is itself, anything else is bad. */
function textField(value: unknown): string | "bad" {
  if (value === undefined || value === null) return "";
  return typeof value === "string" ? value : "bad";
}

/** A number field as the Add form would see it: whole numbers become digits. */
function numberField(value: unknown): string | "bad" {
  if (value === undefined || value === null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isInteger(value)) {
    return String(value);
  }
  return "bad";
}

/**
 * A `bgg_id` or `bgg_rank`: a whole number from 1, as a number or digits.
 * Missing, null, or blank is null.
 */
export function positiveInt(value: unknown): number | null | "bad" {
  if (value === undefined || value === null) return null;
  if (typeof value !== "number" && typeof value !== "string") return "bad";
  const text = String(value).trim();
  if (text === "") return null;
  if (!/^[0-9]+$/.test(text)) return "bad";
  const number = Number(text);
  return number >= 1 && number <= INTEGER_MAX ? number : "bad";
}

/** Slugs trimmed, lowercased, deduped; blank ones dropped. */
export function slugList(value: unknown): string[] | "bad" | "tooMany" {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) return "bad";
  if (value.length > CATEGORY_MAX) return "tooMany";
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") return "bad";
    const slug = item.trim().toLowerCase();
    if (slug !== "" && !out.includes(slug)) out.push(slug);
  }
  return out;
}

const DATA_PREFIX = /^data:image\/[a-z0-9.+-]+;base64,/i;
const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;

/**
 * The cover bytes from `cover_base64`, or null when none was sent. "bad" when the
 * text is not standard base64, or the bytes are not WebP or JPEG within 150 KB.
 * Checked before decoding, because Node's decoder never throws on junk.
 */
export function decodeCover(text: string): BatchCover | null | "bad" {
  const clean = text.replace(DATA_PREFIX, "").replace(/\s+/g, "");
  if (clean === "") return null;
  if (clean.length % 4 !== 0 || !BASE64.test(clean)) return "bad";
  const padding = clean.endsWith("==") ? 2 : clean.endsWith("=") ? 1 : 0;
  if ((clean.length / 4) * 3 - padding > COVER_MAX_BYTES) return "bad";
  const bytes = new Uint8Array(Buffer.from(clean, "base64"));
  if (bytes.byteLength > COVER_MAX_BYTES) return "bad";
  const kind = coverKind(bytes);
  return kind === null ? "bad" : { bytes, kind };
}

/** Checks one game. Unknown keys are ignored. */
export function parseBatchGame(raw: unknown, index: number): ParsedGame {
  const input = isRecord(raw) ? raw : {};
  const fields: BatchFieldErrors = {};

  const nameText = textField(input.name);
  const name = nameText === "bad" ? "" : nameText.trim();
  if (nameText === "bad") fields.name = "notString";

  const numbers: Record<string, string> = {};
  for (const [key] of NUMBER_FIELDS) {
    const value = numberField(input[key]);
    if (value === "bad") {
      fields[key] = "notWholeNumber";
      numbers[key] = "";
    } else {
      numbers[key] = value;
    }
  }

  const descriptionText = textField(input.description);
  if (descriptionText === "bad") fields.description = "notString";

  const checked = validateNewGame({
    name: nameText === "bad" ? "x" : nameText,
    playersMin: numbers.players_min ?? "",
    playersMax: numbers.players_max ?? "",
    playTimeMin: numbers.play_time_min ?? "",
    playTimeMax: numbers.play_time_max ?? "",
    description: descriptionText === "bad" ? "" : descriptionText,
  });
  if (!checked.ok) {
    for (const [key, code] of Object.entries(checked.errors)) {
      const snake = SNAKE[key as NewGameFieldKey];
      if (fields[snake] === undefined) fields[snake] = code;
    }
  }

  const nameZhText = textField(input.name_zh);
  let nameZh: string | null = null;
  if (nameZhText === "bad") fields.name_zh = "notString";
  else if (nameZhText.trim() !== "") {
    nameZh = nameZhText.trim();
    if (length(nameZh) > NAME_ZH_MAX) fields.name_zh = "nameZhLong";
    else if (!hasNameCharacter(nameZh)) fields.name_zh = "nameZhSymbols";
  }

  const descriptionZhText = textField(input.description_zh);
  let descriptionZh: string | null = null;
  if (descriptionZhText === "bad") fields.description_zh = "notString";
  else if (descriptionZhText.trim() !== "") {
    descriptionZh = descriptionZhText.trim();
    if (length(descriptionZh) > DESCRIPTION_ZH_MAX) {
      fields.description_zh = "descriptionZhLong";
    }
  }

  const lists: Record<"feels" | "themes" | "mechanics", string[]> = {
    feels: [],
    themes: [],
    mechanics: [],
  };
  for (const key of ["feels", "themes", "mechanics"] as const) {
    const list = slugList(input[key]);
    if (list === "bad") fields[key] = "notString";
    else if (list === "tooMany") fields[key] = "tooManyCategories";
    else lists[key] = list;
  }

  const bggId = positiveInt(input.bgg_id);
  if (bggId === "bad") fields.bgg_id = "notWholeNumber";
  const bggRank = positiveInt(input.bgg_rank);
  if (bggRank === "bad") fields.bgg_rank = "notWholeNumber";

  const coverText = textField(input.cover_base64);
  if (coverText === "bad") fields.cover_base64 = "notString";

  if (Object.keys(fields).length > 0 || !checked.ok) {
    return { index, name, ok: false, error: "invalid_fields", fields };
  }

  const cover = decodeCover(coverText === "bad" ? "" : coverText);
  if (cover === "bad")
    return { index, name, ok: false, error: "cover_invalid" };

  // A tint in any other form is dropped with a warning, never an error.
  let coverTint: string | null = null;
  let tintIgnored = false;
  const tint = input.cover_tint;
  if (typeof tint === "string" && tint.trim() !== "") {
    const lower = tint.trim().toLowerCase();
    if (isTint(lower)) coverTint = lower;
    else tintIgnored = true;
  } else if (tint !== undefined && tint !== null && tint !== "") {
    tintIgnored = true;
  }

  const game = checked.value;
  return {
    index,
    name,
    ok: true,
    game: {
      name: game.name,
      nameZh,
      description: game.description,
      descriptionZh,
      playersMin: game.playersMin,
      playersMax: game.playersMax,
      playTimeMin: game.playTimeMin,
      playTimeMax: game.playTimeMax,
      feels: lists.feels,
      themes: lists.themes,
      mechanics: lists.mechanics,
      cover,
      coverTint,
      bggId: bggId === "bad" ? null : bggId,
      bggRank: bggRank === "bad" ? null : bggRank,
      tintIgnored,
    },
  };
}

function invalid(message: string): BatchParse {
  return { ok: false, status: 400, error: "invalid_request", message };
}

/** The whole request: size, JSON, email, the game list, then each game. */
export function parseBatchRequest(text: string): BatchParse {
  if (byteLength(text) > BATCH_MAX_BYTES) {
    return { ok: false, status: 413, error: "payload_too_large" };
  }
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return invalid("The body is not valid JSON.");
  }
  if (!isRecord(body)) return invalid("The body must be a JSON object.");

  if (typeof body.email !== "string" || !isBatchEmail(body.email)) {
    return invalid("email is missing or not an email address.");
  }
  const dryRun = body.dry_run;
  if (dryRun !== undefined && dryRun !== null && typeof dryRun !== "boolean") {
    return invalid("dry_run must be true or false.");
  }
  const games = body.games;
  if (!Array.isArray(games)) return invalid("games must be an array.");
  if (games.length === 0) return invalid("games is empty.");
  if (games.length > BATCH_MAX_GAMES) {
    return invalid(`games has more than ${BATCH_MAX_GAMES} entries.`);
  }

  return {
    ok: true,
    request: {
      email: body.email.trim(),
      dryRun: dryRun === true,
      games: games.map((game, index) => parseBatchGame(game, index)),
    },
  };
}
