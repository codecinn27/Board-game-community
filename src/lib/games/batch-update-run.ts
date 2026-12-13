// The batch update runner (spec 0023, AC-7 to AC-14, AC-16). Takes the admin client
// as a parameter (type only), because only `route.ts`, `actions.ts`, and
// `src/lib/supabase/**` may import it. Games run one by one, in array order, each
// all or nothing.

import { type SupabaseClient } from "@supabase/supabase-js";
import { type Database, type Json } from "@/lib/supabase/database.types";
import {
  codeOf,
  coverPathFor,
  coverSlug,
  removeFile,
  uploadCover,
} from "./batch-run";
import {
  type ParsedUpdateGame,
  type UpdateGame,
  type UpdateRequest,
} from "./batch-update";
import { type BatchFieldErrors } from "./batch";
import { trashCover } from "./cover-trash";

type AdminClient = SupabaseClient<Database>;

export type UpdateStatus = "updated" | "unchanged" | "failed";

export type UpdateErrorCode =
  | "invalid_fields"
  | "cover_invalid"
  | "duplicate_game_id"
  | "not_found"
  | "name_taken"
  | "name_zh_taken"
  | "bgg_id_taken"
  | "upload_failed"
  | "save_failed";

export type UpdateWarning =
  | { code: "tint_ignored" }
  | { code: "unknown_categories"; slugs: string[] }
  | { code: "group_kept"; group: string };

export type UpdateResult = {
  index: number;
  game_id?: number;
  name: string;
  status: UpdateStatus;
  changed?: string[];
  error?: UpdateErrorCode;
  fields?: BatchFieldErrors;
  existing_game_id?: number;
  warnings: UpdateWarning[];
};

export type UpdateResponse = {
  dry_run: boolean;
  summary: Record<UpdateStatus, number>;
  results: UpdateResult[];
};

export type UpdateRun = {
  response: UpdateResponse;
  /** True when a real run updated at least one game. */
  changed: boolean;
};

/** What `batch_update_game` answers, read defensively from its jsonb. */
type SqlAnswer = {
  status: UpdateStatus;
  game_name?: string;
  changed?: string[];
  error?: string;
  fields?: BatchFieldErrors;
  existing_game_id?: number;
  unknown_categories: string[];
  kept_groups: string[];
  old_cover_path?: string | null;
};

const LOG_TAG = "[batch-update]";

/** Logs only an index and codes: never the key, base64, or game text. */
function logFailure(index: number, error: UpdateErrorCode, code?: string) {
  console.warn(
    `${LOG_TAG} game failed index=${index} error=${error}${code ? ` code=${code}` : ""}`,
  );
}

const strings = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];

function readAnswer(data: unknown): SqlAnswer | null {
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return null;
  }
  const row = data as Record<string, unknown>;
  const status = row.status;
  if (status !== "updated" && status !== "unchanged" && status !== "failed") {
    return null;
  }
  const answer: SqlAnswer = {
    status,
    unknown_categories: strings(row.unknown_categories),
    kept_groups: strings(row.kept_groups),
  };
  if (typeof row.game_name === "string") answer.game_name = row.game_name;
  if (Array.isArray(row.changed)) answer.changed = strings(row.changed);
  if (typeof row.error === "string") answer.error = row.error;
  if (typeof row.existing_game_id === "number") {
    answer.existing_game_id = row.existing_game_id;
  }
  if (typeof row.fields === "object" && row.fields !== null) {
    answer.fields = row.fields as BatchFieldErrors;
  }
  if (typeof row.old_cover_path === "string") {
    answer.old_cover_path = row.old_cover_path;
  }
  return answer;
}

const FAILED_CODES: UpdateErrorCode[] = [
  "invalid_fields",
  "not_found",
  "name_taken",
  "name_zh_taken",
  "bgg_id_taken",
];

async function runGame(
  admin: AdminClient,
  game: UpdateGame,
  index: number,
  savedName: string | undefined,
  dryRun: boolean,
): Promise<{ result: UpdateResult; changed: boolean }> {
  const warnings: UpdateWarning[] = game.tintIgnored
    ? [{ code: "tint_ignored" }]
    : [];
  const sentName = game.name ?? "";
  const base = { index, game_id: game.gameId };
  const failed = (
    error: UpdateErrorCode,
    code?: string,
    extra: Partial<UpdateResult> = {},
  ) => {
    logFailure(index, error, code);
    return {
      result: {
        ...base,
        name: savedName ?? sentName,
        ...extra,
        status: "failed" as const,
        error,
        warnings,
      },
      changed: false,
    };
  };

  if (savedName === undefined) return failed("not_found");

  // A new cover is uploaded first; only the save knows if it is used. The file
  // is named after the game's name after this update (AC-7).
  let path: string | null = null;
  if (game.cover !== null) {
    const slug = coverSlug(game.name ?? savedName);
    if (dryRun) {
      path = coverPathFor(game.cover.kind, slug);
    } else {
      const upload = await uploadCover(admin, game.cover, slug);
      if (!upload.ok) return failed("upload_failed", upload.code);
      path = upload.path;
    }
  }
  const dropUpload = async () => {
    if (path !== null && !dryRun) await removeFile(admin, path, index);
  };

  let data: unknown;
  try {
    const answer = await admin.rpc("batch_update_game", {
      p_game_id: game.gameId,
      p_fields: game.fields as Json,
      p_cover_path: path as string,
      p_cover_tint: game.coverTint as string,
      p_dry_run: dryRun,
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

  if (answer.unknown_categories.length > 0) {
    warnings.push({
      code: "unknown_categories",
      slugs: answer.unknown_categories,
    });
  }
  for (const group of answer.kept_groups) {
    warnings.push({ code: "group_kept", group });
  }

  if (answer.status === "failed") {
    await dropUpload();
    const error = FAILED_CODES.find((code) => code === answer.error);
    const extra: Partial<UpdateResult> = {};
    if (answer.existing_game_id !== undefined) {
      extra.existing_game_id = answer.existing_game_id;
    }
    if (answer.fields) extra.fields = answer.fields;
    return failed(
      error ?? "save_failed",
      error ? undefined : "bad_error",
      extra,
    );
  }

  const name = answer.game_name ?? savedName;
  if (answer.status === "unchanged") {
    await dropUpload();
    return {
      result: { ...base, name, status: "unchanged", warnings },
      changed: false,
    };
  }

  // Updated. The old cover goes to the recycle bin after the commit (AC-7).
  if (!dryRun && answer.old_cover_path) {
    await trashCover(admin, answer.old_cover_path, game.gameId, null);
  }
  return {
    result: {
      ...base,
      name,
      status: "updated",
      changed: answer.changed ?? [],
      warnings,
    },
    changed: !dryRun,
  };
}

/**
 * Runs a parsed update batch: one read of the saved names, then every game in
 * order. Throws only when that read fails; each game's failure is in its result.
 */
export async function updateGamesBatch(
  admin: AdminClient,
  request: UpdateRequest,
): Promise<UpdateRun> {
  const ids = request.games.flatMap((g) => (g.ok ? [g.game.gameId] : []));
  const saved = new Map<number, string>();
  if (ids.length > 0) {
    const { data, error } = await admin
      .from("games")
      .select("id, name")
      .in("id", ids);
    if (error) {
      throw new Error(`games read failed code=${codeOf(error) ?? "unknown"}`);
    }
    for (const row of data ?? []) saved.set(row.id, row.name);
  }

  const results: UpdateResult[] = [];
  let changed = false;

  for (const parsed of request.games) {
    if (!parsed.ok) {
      logFailure(parsed.index, parsed.error);
      results.push(failedParse(parsed));
      continue;
    }
    const run = await runGame(
      admin,
      parsed.game,
      parsed.index,
      saved.get(parsed.game.gameId),
      request.dryRun,
    );
    results.push(run.result);
    changed = changed || run.changed;
  }

  const summary = { updated: 0, unchanged: 0, failed: 0 };
  for (const result of results) summary[result.status] += 1;

  return {
    response: { dry_run: request.dryRun, summary, results },
    changed,
  };
}

function failedParse(parsed: Extract<ParsedUpdateGame, { ok: false }>) {
  const result: UpdateResult = {
    index: parsed.index,
    name: parsed.name,
    status: "failed",
    error: parsed.error,
    warnings: [],
  };
  if (parsed.gameId !== null) result.game_id = parsed.gameId;
  if (parsed.error === "invalid_fields") result.fields = parsed.fields;
  return result;
}
