// The batch runner (spec 0020, AC-4 to AC-12, AC-16). Takes the admin client as
// a parameter (type only), because only `route.ts`, `actions.ts`, and
// `src/lib/supabase/**` may import it. Games run one by one, in array order.

import { type SupabaseClient } from "@supabase/supabase-js";
import { type Database } from "@/lib/supabase/database.types";
import {
  normalizeName,
  type BatchFieldErrors,
  type BatchGame,
  type BatchRequest,
} from "./batch";
import { COVER_CACHE_SECONDS } from "./cover-image";

type AdminClient = SupabaseClient<Database>;

export type BatchStatus = "created" | "owned_existing" | "exists" | "failed";

export type BatchErrorCode =
  "invalid_fields" | "cover_invalid" | "upload_failed" | "save_failed";

export type BatchWarning =
  | { code: "tint_ignored" }
  | { code: "bgg_id_kept" }
  | { code: "unknown_categories"; slugs: string[] };

export type BatchResult = {
  index: number;
  name: string;
  status: BatchStatus;
  game_id?: number;
  existing_game_id?: number;
  cover_filled?: boolean;
  /** An existing game got its `bgg_id` or `bgg_rank` filled. */
  bgg_filled?: boolean;
  error?: BatchErrorCode;
  fields?: BatchFieldErrors;
  warnings: BatchWarning[];
};

export type BatchResponse = {
  dry_run: boolean;
  member: "matched" | "unmatched";
  summary: Record<Exclude<BatchStatus, "failed"> | "failed", number>;
  results: BatchResult[];
};

export type BatchRun = {
  response: BatchResponse;
  /** True when a real run created a game, added an owner, or filled a cover. */
  changed: boolean;
};

/** What `batch_add_game` answers, read defensively from its jsonb. */
type SqlAnswer = {
  status: BatchStatus;
  game_id?: number;
  existing_game_id?: number;
  cover_filled?: boolean;
  bgg_filled?: boolean;
  bgg_id_kept?: boolean;
  error?: string;
  unknown_categories?: string[];
};

const LOG_TAG = "[batch-add]";
const BUCKET = "covers";

/** Logs only an index and codes: never the email, key, base64, or details. */
function logFailure(index: number, error: BatchErrorCode, code?: string) {
  console.warn(
    `${LOG_TAG} game failed index=${index} error=${error}${code ? ` code=${code}` : ""}`,
  );
}

export function codeOf(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const source = error as {
    code?: unknown;
    statusCode?: unknown;
    status?: unknown;
  };
  for (const value of [source.code, source.statusCode, source.status]) {
    if (typeof value === "string" && value !== "") return value;
    if (typeof value === "number") return String(value);
  }
  return undefined;
}

function readAnswer(data: unknown): SqlAnswer | null {
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return null;
  }
  const row = data as Record<string, unknown>;
  const status = row.status;
  if (
    status !== "created" &&
    status !== "owned_existing" &&
    status !== "exists" &&
    status !== "failed"
  ) {
    return null;
  }
  const answer: SqlAnswer = { status };
  if (typeof row.game_id === "number") answer.game_id = row.game_id;
  if (typeof row.existing_game_id === "number") {
    answer.existing_game_id = row.existing_game_id;
  }
  if (typeof row.cover_filled === "boolean") {
    answer.cover_filled = row.cover_filled;
  }
  if (typeof row.error === "string") answer.error = row.error;
  if (typeof row.bgg_filled === "boolean") answer.bgg_filled = row.bgg_filled;
  if (row.bgg_id_kept === true) answer.bgg_id_kept = true;
  if (Array.isArray(row.unknown_categories)) {
    answer.unknown_categories = row.unknown_categories.filter(
      (slug): slug is string => typeof slug === "string",
    );
  }
  return answer;
}

/** A SQL null for a nullable argument (the generated argument types are strict). */
function orNull<T>(value: T | null): T {
  return value as T;
}

/** The longest name part of a cover file, before `-N` and the extension. */
export const COVER_NAME_MAX = 80;
/** `name.webp`, then `name-2.webp` up to this many tries, then a random id. */
export const COVER_NAME_TRIES = 20;

/**
 * The game name as a cover file name part, in the style of the seeded covers
 * (`love-letter.webp`): accents dropped, lowercase, every run of other
 * characters one `-`. Null when no Latin letter or digit is left (a Chinese only
 * name), since Storage refuses non ASCII keys.
 */
export function coverSlug(name: string): string | null {
  const slug = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, COVER_NAME_MAX)
    .replace(/-+$/, "");
  return slug === "" ? null : slug;
}

/** `pinocchio.webp`, `pinocchio-2.webp` for try 2, or `<uuid>.webp` without a slug. */
export function coverPathFor(
  kind: "webp" | "jpeg",
  slug: string | null = null,
  attempt = 1,
): string {
  const extension = kind === "webp" ? "webp" : "jpg";
  if (slug === null) return `${crypto.randomUUID()}.${extension}`;
  return `${slug}${attempt > 1 ? `-${attempt}` : ""}.${extension}`;
}

/** True when Storage refused an upload because the file name is taken. */
export function isNameTaken(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const source = error as {
    statusCode?: unknown;
    status?: unknown;
    error?: unknown;
    message?: unknown;
  };
  return (
    source.statusCode === "409" ||
    source.status === 409 ||
    source.error === "Duplicate" ||
    (typeof source.message === "string" &&
      /already exists/i.test(source.message))
  );
}

/**
 * The names among `paths` that sit in the recycle bin (`cover_trash`), or null
 * when the bin cannot be read.
 */
async function namesInBin(
  admin: AdminClient,
  paths: string[],
): Promise<Set<string> | null> {
  if (paths.length === 0) return new Set();
  try {
    const { data, error } = await admin
      .from("cover_trash")
      .select("path")
      .in("path", paths);
    if (error || data === null) return null;
    return new Set(data.map((row) => row.path));
  } catch {
    return null;
  }
}

/**
 * Uploads a cover under the game's name, never overwriting a file: a taken
 * name moves on to `-2`, `-3` and so on, and a game with no slug or no free
 * name gets a random id. Answers the path used, or the error code.
 *
 * A name still in the recycle bin counts as taken, because a cached copy of
 * the old picture may live for `COVER_CACHE_SECONDS` (as long as the bin keeps
 * it). If the bin cannot be read, only the random id is tried.
 */
export async function uploadCover(
  admin: AdminClient,
  cover: NonNullable<BatchGame["cover"]>,
  slug: string | null,
): Promise<{ ok: true; path: string } | { ok: false; code: string }> {
  const named: string[] = [];
  if (slug !== null) {
    for (let attempt = 1; attempt <= COVER_NAME_TRIES; attempt += 1) {
      named.push(coverPathFor(cover.kind, slug, attempt));
    }
  }
  const binned = await namesInBin(admin, named);
  const paths =
    binned === null ? [] : named.filter((path) => !binned.has(path));
  paths.push(coverPathFor(cover.kind));
  for (const path of paths) {
    try {
      const { error } = await admin.storage
        .from(BUCKET)
        .upload(path, cover.bytes, {
          contentType: cover.kind === "webp" ? "image/webp" : "image/jpeg",
          cacheControl: String(COVER_CACHE_SECONDS),
          upsert: false,
        });
      if (!error) return { ok: true, path };
      if (!isNameTaken(error)) {
        return { ok: false, code: codeOf(error) ?? "unknown" };
      }
    } catch (error) {
      if (!isNameTaken(error)) {
        return { ok: false, code: codeOf(error) ?? "throw" };
      }
    }
  }
  return { ok: false, code: "409" };
}

/** The dry run's memory of what earlier games in this batch would have created. */
type Memory = {
  names: Map<string, { hasCover: boolean }>;
  bggIds: Map<number, { hasCover: boolean }>;
};

export async function removeFile(
  admin: AdminClient,
  path: string,
  index: number,
) {
  try {
    const { error } = await admin.storage.from(BUCKET).remove([path]);
    if (error) {
      console.warn(
        `${LOG_TAG} unused cover not removed index=${index} code=${codeOf(error) ?? "unknown"}`,
      );
    }
  } catch (error) {
    console.warn(
      `${LOG_TAG} unused cover not removed index=${index} code=${codeOf(error) ?? "throw"}`,
    );
  }
}

async function runGame(
  admin: AdminClient,
  game: BatchGame,
  index: number,
  context: { memberId: string | null; email: string; dryRun: boolean },
  memory: Memory,
): Promise<{ result: BatchResult; changed: boolean }> {
  const warnings: BatchWarning[] = game.tintIgnored
    ? [{ code: "tint_ignored" }]
    : [];
  const base = { index, name: game.name, warnings };
  const failed = (
    error: BatchErrorCode,
    code?: string,
    extra: Partial<BatchResult> = {},
  ) => {
    logFailure(index, error, code);
    return {
      result: { ...base, ...extra, status: "failed" as const, error },
      changed: false,
    };
  };

  // Dry run: a repeat of a name created earlier in this batch reads as existing.
  const norm = normalizeName(game.name);
  if (context.dryRun) {
    const earlier =
      (game.bggId === null ? undefined : memory.bggIds.get(game.bggId)) ??
      memory.names.get(norm);
    if (earlier) {
      const coverFilled = game.cover !== null && !earlier.hasCover;
      if (coverFilled) earlier.hasCover = true;
      return {
        result: {
          ...base,
          status: context.memberId === null ? "exists" : "owned_existing",
          cover_filled: coverFilled,
        },
        changed: false,
      };
    }
  }

  // Every valid cover is uploaded first; only the save knows if it is used.
  // The file is named after the game (`pinocchio.webp`); a dry run uploads
  // nothing, so it only names the first choice.
  let path: string | null = null;
  if (game.cover !== null) {
    const slug = coverSlug(game.name);
    if (context.dryRun) {
      path = coverPathFor(game.cover.kind, slug);
    } else {
      const upload = await uploadCover(admin, game.cover, slug);
      if (!upload.ok) return failed("upload_failed", upload.code);
      path = upload.path;
    }
  }
  const dropUpload = async () => {
    if (path !== null && !context.dryRun) await removeFile(admin, path, index);
  };

  let data: unknown;
  try {
    const answer = await admin.rpc("batch_add_game", {
      p_member_id: orNull(context.memberId),
      p_email: context.email,
      p_name: game.name,
      p_name_zh: orNull(game.nameZh),
      p_description: orNull(game.description),
      p_description_zh: orNull(game.descriptionZh),
      p_players_min: orNull(game.playersMin),
      p_players_max: orNull(game.playersMax),
      p_play_time_min: orNull(game.playTimeMin),
      p_play_time_max: orNull(game.playTimeMax),
      p_feels: game.feels,
      p_themes: game.themes,
      p_mechanics: game.mechanics,
      p_cover_path: orNull(path),
      p_cover_tint: orNull(game.coverTint),
      p_dry_run: context.dryRun,
      p_bgg_id: orNull(game.bggId),
      p_bgg_rank: orNull(game.bggRank),
    });
    if (answer.error) {
      await dropUpload();
      return failed("save_failed", codeOf(answer.error) ?? "unknown");
    }
    data = answer.data;
  } catch (error) {
    await dropUpload();
    return failed("save_failed", codeOf(error) ?? "throw");
  }

  const answer = readAnswer(data);
  if (answer === null) {
    await dropUpload();
    return failed("save_failed", "bad_answer");
  }
  if (answer.unknown_categories && answer.unknown_categories.length > 0) {
    warnings.push({
      code: "unknown_categories",
      slugs: answer.unknown_categories,
    });
  }

  if (answer.status === "failed") {
    await dropUpload();
    return failed("save_failed", "failed_answer");
  }

  if (context.dryRun && answer.status === "created") {
    const created = { hasCover: game.cover !== null };
    memory.names.set(norm, created);
    if (game.bggId !== null) memory.bggIds.set(game.bggId, created);
  }

  if (answer.status === "created") {
    const result: BatchResult = { ...base, status: "created" };
    if (answer.game_id !== undefined) result.game_id = answer.game_id;
    return { result, changed: !context.dryRun };
  }

  if (answer.bgg_id_kept) warnings.push({ code: "bgg_id_kept" });
  const coverFilled = answer.cover_filled === true;
  if (!coverFilled) await dropUpload();
  const result: BatchResult = {
    ...base,
    status: answer.status,
    cover_filled: coverFilled,
  };
  if (answer.bgg_filled !== undefined) result.bgg_filled = answer.bgg_filled;
  if (answer.game_id !== undefined) result.game_id = answer.game_id;
  return {
    result,
    changed:
      !context.dryRun && (answer.status === "owned_existing" || coverFilled),
  };
}

/**
 * Runs a parsed batch: the member once, then every game in order. Throws only
 * when the member lookup itself fails; each game's failure is in its result.
 */
export async function addGamesBatch(
  admin: AdminClient,
  request: BatchRequest,
): Promise<BatchRun> {
  const { data: memberId, error } = await admin.rpc("batch_member", {
    p_email: request.email,
  });
  if (error)
    throw new Error(`batch_member failed code=${codeOf(error) ?? "unknown"}`);
  const member = typeof memberId === "string" ? memberId : null;

  const context = {
    memberId: member,
    email: request.email,
    dryRun: request.dryRun,
  };
  const memory: Memory = {
    names: new Map(),
    bggIds: new Map(),
  };
  const results: BatchResult[] = [];
  let changed = false;

  for (const parsed of request.games) {
    if (!parsed.ok) {
      logFailure(parsed.index, parsed.error);
      const result: BatchResult = {
        index: parsed.index,
        name: parsed.name,
        status: "failed",
        error: parsed.error,
        warnings: [],
      };
      if (parsed.error === "invalid_fields") result.fields = parsed.fields;
      results.push(result);
      continue;
    }
    const run = await runGame(
      admin,
      parsed.game,
      parsed.index,
      context,
      memory,
    );
    results.push(run.result);
    changed = changed || run.changed;
  }

  const summary = { created: 0, owned_existing: 0, exists: 0, failed: 0 };
  for (const result of results) summary[result.status] += 1;

  return {
    response: {
      dry_run: request.dryRun,
      member: member === null ? "unmatched" : "matched",
      summary,
      results,
    },
    changed,
  };
}
