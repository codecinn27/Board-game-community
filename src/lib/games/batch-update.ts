// The batch update request parser (spec 0023, AC-2 to AC-9). Pure: no database, no
// network. Unlike batch add, only the keys a game object holds are checked and sent,
// so a key left out keeps the saved value. `null` is a present key.

import { isTint } from "./cover-image";
import {
  BATCH_MAX_BYTES,
  BATCH_MAX_GAMES,
  DESCRIPTION_ZH_MAX,
  NAME_ZH_MAX,
  byteLength,
  decodeCover,
  isRecord,
  length,
  positiveInt,
  slugList,
  type BatchCover,
  type BatchFieldErrors,
} from "./batch";
import { hasNameCharacter, validateNewGame } from "./new-game";

export const UPDATE_MAX_GAMES = BATCH_MAX_GAMES;

export type UpdateFieldError =
  | "gameIdRequired"
  | "notWholeNumber"
  | "notString"
  | "tooManyCategories"
  | "nameRequired"
  | "nameLong"
  | "nameSymbols"
  | "descriptionLong"
  | "nameZhLong"
  | "nameZhSymbols"
  | "descriptionZhLong"
  | "playersWhole"
  | "playTimeWhole"
  | "playersOrder"
  | "playTimeOrder";

/** The `p_fields` object for `batch_update_game`: only the keys that were sent. */
export type UpdateFields = Record<string, string | number | string[] | null>;

export type UpdateGame = {
  gameId: number;
  fields: UpdateFields;
  /** The name that was sent, if any (the cover file name uses it). */
  name: string | null;
  cover: BatchCover | null;
  coverTint: string | null;
  /** True when a tint was sent but not used. */
  tintIgnored: boolean;
};

export type ParsedUpdateGame =
  | {
      index: number;
      gameId: number | null;
      name: string;
      ok: true;
      game: UpdateGame;
    }
  | {
      index: number;
      gameId: number | null;
      name: string;
      ok: false;
      error: "invalid_fields";
      fields: BatchFieldErrors;
    }
  | {
      index: number;
      gameId: number | null;
      name: string;
      ok: false;
      error: "cover_invalid" | "duplicate_game_id";
    };

export type UpdateRequest = { dryRun: boolean; games: ParsedUpdateGame[] };

export type UpdateParse =
  | { ok: true; request: UpdateRequest }
  | { ok: false; status: 413; error: "payload_too_large" }
  | { ok: false; status: 400; error: "invalid_request"; message: string };

const has = (obj: Record<string, unknown>, key: string): boolean =>
  Object.hasOwn(obj, key);

/** Blank means none: null, "", or only spaces. */
function isBlank(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    (typeof value === "string" && value.trim() === "")
  );
}

/** A whole number as a JSON number or a string of digits, as digits. */
function wholeText(value: unknown): string | "bad" {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isInteger(value)) {
    return String(value);
  }
  return "bad";
}

function parseGameId(
  input: Record<string, unknown>,
): number | UpdateFieldError {
  const value = input.game_id;
  if (isBlank(value)) return "gameIdRequired";
  const text = wholeText(value);
  if (text === "bad") return "notWholeNumber";
  const trimmed = text.trim();
  if (!/^[0-9]{1,16}$/.test(trimmed)) return "notWholeNumber";
  const id = Number(trimmed);
  return Number.isSafeInteger(id) && id >= 1 ? id : "notWholeNumber";
}

const NUMBER_KEYS: [
  string,
  "playersMin" | "playersMax" | "playTimeMin" | "playTimeMax",
][] = [
  ["players_min", "playersMin"],
  ["players_max", "playersMax"],
  ["play_time_min", "playTimeMin"],
  ["play_time_max", "playTimeMax"],
];

/** Checks one game. Unknown keys are ignored. */
export function parseUpdateGame(raw: unknown, index: number): ParsedUpdateGame {
  const input = isRecord(raw) ? raw : {};
  const fields: BatchFieldErrors = {};
  const out: UpdateFields = {};

  const id = parseGameId(input);
  const gameId = typeof id === "number" ? id : null;
  if (typeof id === "string") fields.game_id = id;

  // name
  let sentName: string | null = null;
  let nameForCheck = "x";
  if (has(input, "name")) {
    const value = input.name;
    if (value === null) fields.name = "nameRequired";
    else if (typeof value !== "string") fields.name = "notString";
    else {
      nameForCheck = value;
      sentName = value.trim();
    }
  }

  // numbers: blank or null clears; anything else must be a whole number
  const numberText: Record<string, string> = {
    playersMin: "",
    playersMax: "",
    playTimeMin: "",
    playTimeMax: "",
  };
  const sentNumber = new Set<string>();
  for (const [snake, camel] of NUMBER_KEYS) {
    if (!has(input, snake)) continue;
    sentNumber.add(snake);
    const value = input[snake];
    if (isBlank(value)) continue;
    const text = wholeText(value);
    if (text === "bad") fields[snake] = "notWholeNumber";
    else numberText[camel] = text;
  }

  // description
  let descriptionText = "";
  if (has(input, "description")) {
    const value = input.description;
    if (value !== null && typeof value !== "string") {
      fields.description = "notString";
    } else {
      descriptionText = value ?? "";
    }
  }

  // The Add form rules, run once with stand ins for the keys that were not sent.
  const checked = validateNewGame({
    name: nameForCheck,
    playersMin: numberText.playersMin ?? "",
    playersMax: numberText.playersMax ?? "",
    playTimeMin: numberText.playTimeMin ?? "",
    playTimeMax: numberText.playTimeMax ?? "",
    description: descriptionText,
  });
  if (!checked.ok) {
    const e = checked.errors;
    if (sentName !== null && e.name && fields.name === undefined) {
      fields.name = e.name;
    }
    if (has(input, "description") && e.description && !fields.description) {
      fields.description = e.description;
    }
    const map: [string, string | undefined][] = [
      ["players_min", e.playersMin],
      ["players_max", e.playersMax],
      ["play_time_min", e.playTimeMin],
      ["play_time_max", e.playTimeMax],
    ];
    for (const [snake, code] of map) {
      if (code && sentNumber.has(snake) && fields[snake] === undefined) {
        fields[snake] = code as UpdateFieldError;
      }
    }
  }

  // name_zh and description_zh
  let nameZh: string | null | undefined;
  if (has(input, "name_zh")) {
    const value = input.name_zh;
    if (value !== null && typeof value !== "string")
      fields.name_zh = "notString";
    else {
      const text = (value ?? "").trim();
      if (text === "") nameZh = null;
      else if (length(text) > NAME_ZH_MAX) fields.name_zh = "nameZhLong";
      else if (!hasNameCharacter(text)) fields.name_zh = "nameZhSymbols";
      else nameZh = text;
    }
  }
  let descriptionZh: string | null | undefined;
  if (has(input, "description_zh")) {
    const value = input.description_zh;
    if (value !== null && typeof value !== "string") {
      fields.description_zh = "notString";
    } else {
      const text = (value ?? "").trim();
      if (length(text) > DESCRIPTION_ZH_MAX) {
        fields.description_zh = "descriptionZhLong";
      } else descriptionZh = text === "" ? null : text;
    }
  }

  // tag groups: null keeps the group (key left out of p_fields), [] clears it
  const groups: Record<"feels" | "themes" | "mechanics", string[] | undefined> =
    {
      feels: undefined,
      themes: undefined,
      mechanics: undefined,
    };
  for (const key of ["feels", "themes", "mechanics"] as const) {
    if (!has(input, key) || input[key] === null) continue;
    const list = slugList(input[key]);
    if (list === "bad") fields[key] = "notString";
    else if (list === "tooMany") fields[key] = "tooManyCategories";
    else groups[key] = list;
  }

  // BGG numbers: blank or null clears.
  const bgg: UpdateFields = {};
  for (const key of ["bgg_id", "bgg_rank"] as const) {
    if (!has(input, key)) continue;
    const value = positiveInt(input[key]);
    if (value === "bad") fields[key] = "notWholeNumber";
    else bgg[key] = value;
  }

  const coverValue = input.cover_base64;
  let coverText = "";
  if (!isBlank(coverValue)) {
    if (typeof coverValue === "string") coverText = coverValue;
    else fields.cover_base64 = "notString";
  }

  const displayName = sentName ?? "";
  if (Object.keys(fields).length > 0) {
    return {
      index,
      gameId,
      name: displayName,
      ok: false,
      error: "invalid_fields",
      fields,
    };
  }

  const cover = decodeCover(coverText);
  if (cover === "bad") {
    return {
      index,
      gameId,
      name: displayName,
      ok: false,
      error: "cover_invalid",
    };
  }

  // The values for p_fields, only for the keys that were sent.
  if (sentName !== null) out.name = sentName;
  if (nameZh !== undefined) out.name_zh = nameZh;
  if (has(input, "description")) {
    const text = descriptionText.trim();
    out.description = text === "" ? null : text;
  }
  if (descriptionZh !== undefined) out.description_zh = descriptionZh;
  if (checked.ok) {
    const v = checked.value;
    const values = {
      players_min: v.playersMin,
      players_max: v.playersMax,
      play_time_min: v.playTimeMin,
      play_time_max: v.playTimeMax,
    };
    for (const [snake, value] of Object.entries(values)) {
      if (sentNumber.has(snake)) out[snake] = value;
    }
  }
  for (const key of ["feels", "themes", "mechanics"] as const) {
    const list = groups[key];
    if (list !== undefined) out[key] = list;
  }

  Object.assign(out, bgg);

  // The tint counts only with a new cover.
  let coverTint: string | null = null;
  let tintIgnored = false;
  const tint = input.cover_tint;
  if (!isBlank(tint)) {
    if (
      cover !== null &&
      typeof tint === "string" &&
      isTint(tint.trim().toLowerCase())
    ) {
      coverTint = tint.trim().toLowerCase();
    } else {
      tintIgnored = true;
    }
  }

  return {
    index,
    gameId,
    name: displayName,
    ok: true,
    game: {
      gameId: gameId as number,
      fields: out,
      name: sentName,
      cover,
      coverTint,
      tintIgnored,
    },
  };
}

function invalid(message: string): UpdateParse {
  return { ok: false, status: 400, error: "invalid_request", message };
}

/** The whole request: size, JSON, the game list, then each game. */
export function parseUpdateRequest(text: string): UpdateParse {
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

  const dryRun = body.dry_run;
  if (dryRun !== undefined && dryRun !== null && typeof dryRun !== "boolean") {
    return invalid("dry_run must be true or false.");
  }
  const games = body.games;
  if (!Array.isArray(games)) return invalid("games must be an array.");
  if (games.length === 0) return invalid("games is empty.");
  if (games.length > UPDATE_MAX_GAMES) {
    return invalid(`games has more than ${UPDATE_MAX_GAMES} entries.`);
  }

  // The same game_id twice: the first valid one runs, later ones fail (AC-9).
  const seen = new Set<number>();
  const parsed = games.map((game, index): ParsedUpdateGame => {
    const result = parseUpdateGame(game, index);
    if (!result.ok || result.gameId === null) return result;
    if (seen.has(result.gameId)) {
      return {
        index,
        gameId: result.gameId,
        name: result.name,
        ok: false,
        error: "duplicate_game_id",
      };
    }
    seen.add(result.gameId);
    return result;
  });

  return { ok: true, request: { dryRun: dryRun === true, games: parsed } };
}
