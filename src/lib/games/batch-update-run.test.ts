import { beforeEach, describe, expect, it, vi } from "vitest";
import { type SupabaseClient } from "@supabase/supabase-js";
import { type Database } from "@/lib/supabase/database.types";
import { parseUpdateRequest, type UpdateRequest } from "./batch-update";
import { updateGamesBatch } from "./batch-update-run";

// Spec 0023, AC-7 to AC-14 and AC-16, against a fake client that answers what
// `batch_update_game` answers (the real function has its own pgTAP tests).

const WEBP = Buffer.from([
  0x52, 0x49, 0x46, 0x46, 0x10, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56,
  0x50, 0x38, 0x20,
]).toString("base64");

type Args = Record<string, unknown>;
type Answer = Record<string, unknown>;

function fakeClient(options: {
  saved?: Record<number, string>;
  answers?: Record<number, Answer>;
  failUpload?: boolean;
  rpcThrows?: boolean;
}) {
  const saved = options.saved ?? { 1: "Alpha", 2: "Beta" };
  const uploads: string[] = [];
  const removed: string[] = [];
  const moved: string[] = [];
  const trashRows: Args[] = [];
  const calls: Args[] = [];

  const client = {
    rpc: vi.fn(async (_fn: string, args: Args) => {
      calls.push(args);
      if (options.rpcThrows) throw new Error("boom");
      const answer = options.answers?.[args.p_game_id as number] ?? {
        status: "updated",
        game_name: saved[args.p_game_id as number],
        changed: ["description_zh"],
        unknown_categories: [],
        kept_groups: [],
      };
      return { data: answer, error: null };
    }),
    from: vi.fn((table: string) => {
      if (table === "cover_trash") {
        return {
          insert: (row: Args) => {
            trashRows.push(row);
            return {
              select: () => ({
                single: async () => ({ data: { id: 7 }, error: null }),
              }),
            };
          },
          delete: () => ({ eq: async () => ({ error: null }) }),
          // The bin check in `uploadCover`: nothing is in the bin here.
          select: () => ({
            in: async () => ({ data: [], error: null }),
          }),
        };
      }
      return {
        select: () => ({
          in: async (_col: string, ids: number[]) => ({
            data: ids
              .filter((id) => saved[id] !== undefined)
              .map((id) => ({ id, name: saved[id] })),
            error: null,
          }),
        }),
      };
    }),
    storage: {
      from: vi.fn((bucket: string) => ({
        upload: vi.fn(async (path: string) => {
          if (options.failUpload) {
            return {
              data: null,
              error: { message: "nope", statusCode: "500" },
            };
          }
          uploads.push(`${bucket}/${path}`);
          return { data: { path }, error: null };
        }),
        remove: vi.fn(async (paths: string[]) => {
          removed.push(...paths.map((p) => `${bucket}/${p}`));
          return { data: null, error: null };
        }),
        move: vi.fn(async (path: string) => {
          moved.push(path);
          return { data: null, error: null };
        }),
      })),
    },
  };
  return {
    admin: client as unknown as SupabaseClient<Database>,
    client,
    uploads,
    removed,
    moved,
    trashRows,
    calls,
  };
}

function request(body: unknown): UpdateRequest {
  const parsed = parseUpdateRequest(JSON.stringify(body));
  if (!parsed.ok) throw new Error("bad request in test");
  return parsed.request;
}

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

describe("updateGamesBatch (AC-11, AC-13)", () => {
  it("answers updated with the changed keys and a summary", async () => {
    const fake = fakeClient({});
    const run = await updateGamesBatch(
      fake.admin,
      request({ games: [{ game_id: 1, description_zh: "中文" }] }),
    );
    expect(run.changed).toBe(true);
    expect(run.response.summary).toEqual({
      updated: 1,
      unchanged: 0,
      failed: 0,
    });
    expect(run.response.results[0]).toMatchObject({
      index: 0,
      game_id: 1,
      name: "Alpha",
      status: "updated",
      changed: ["description_zh"],
      warnings: [],
    });
    expect(fake.calls[0]).toMatchObject({
      p_game_id: 1,
      p_fields: { description_zh: "中文" },
      p_dry_run: false,
    });
  });

  it("reports unchanged without marking the run changed", async () => {
    const fake = fakeClient({
      answers: {
        1: {
          status: "unchanged",
          game_name: "Alpha",
          unknown_categories: [],
          kept_groups: [],
        },
      },
    });
    const run = await updateGamesBatch(
      fake.admin,
      request({ games: [{ game_id: 1, name: "Alpha" }] }),
    );
    expect(run.changed).toBe(false);
    expect(run.response.results[0]).toMatchObject({ status: "unchanged" });
  });

  it("turns the function's lists into warnings", async () => {
    const fake = fakeClient({
      answers: {
        1: {
          status: "updated",
          game_name: "Alpha",
          changed: ["feels"],
          unknown_categories: ["mechanics:deck-builder"],
          kept_groups: ["themes"],
        },
      },
    });
    const run = await updateGamesBatch(
      fake.admin,
      request({ games: [{ game_id: 1, feels: ["party-games"] }] }),
    );
    expect(run.response.results[0]?.warnings).toEqual([
      { code: "unknown_categories", slugs: ["mechanics:deck-builder"] },
      { code: "group_kept", group: "themes" },
    ]);
  });
});

describe("updateGamesBatch failures (AC-9, AC-10, AC-12, AC-13)", () => {
  it("fails an unknown id before any upload", async () => {
    const fake = fakeClient({});
    const run = await updateGamesBatch(
      fake.admin,
      request({ games: [{ game_id: 99, cover_base64: WEBP }] }),
    );
    expect(run.response.results[0]).toMatchObject({
      status: "failed",
      error: "not_found",
      game_id: 99,
    });
    expect(fake.uploads).toEqual([]);
    expect(fake.calls).toEqual([]);
  });

  it("carries a name clash with the other game's id and removes the upload", async () => {
    const fake = fakeClient({
      answers: {
        1: {
          status: "failed",
          error: "name_taken",
          existing_game_id: 2,
          unknown_categories: [],
          kept_groups: [],
        },
      },
    });
    const run = await updateGamesBatch(
      fake.admin,
      request({ games: [{ game_id: 1, name: "Beta", cover_base64: WEBP }] }),
    );
    expect(run.response.results[0]).toMatchObject({
      status: "failed",
      error: "name_taken",
      existing_game_id: 2,
      name: "Alpha",
    });
    expect(fake.removed).toEqual(["covers/beta.webp"]);
    expect(run.changed).toBe(false);
  });

  it("passes the order error fields through", async () => {
    const fake = fakeClient({
      answers: {
        1: {
          status: "failed",
          error: "invalid_fields",
          fields: { players_max: "playersOrder" },
          unknown_categories: [],
          kept_groups: [],
        },
      },
    });
    const run = await updateGamesBatch(
      fake.admin,
      request({ games: [{ game_id: 1, players_max: 1 }] }),
    );
    expect(run.response.results[0]).toMatchObject({
      error: "invalid_fields",
      fields: { players_max: "playersOrder" },
    });
  });

  it("keeps going after a bad game and counts it", async () => {
    const fake = fakeClient({});
    const run = await updateGamesBatch(
      fake.admin,
      request({
        games: [
          { game_id: 1, cover_base64: "not base64!" },
          { game_id: 2, players_min: 4.5 },
          { game_id: 1, description_zh: "ok" },
          { game_id: 1 },
        ],
      }),
    );
    expect(run.response.results.map((r) => r.error ?? r.status)).toEqual([
      "cover_invalid",
      "invalid_fields",
      "updated",
      "duplicate_game_id",
    ]);
    expect(run.response.summary).toEqual({
      updated: 1,
      unchanged: 0,
      failed: 3,
    });
  });

  it("fails a game whose save throws, with save_failed", async () => {
    const fake = fakeClient({ rpcThrows: true });
    const run = await updateGamesBatch(
      fake.admin,
      request({ games: [{ game_id: 1, name: "Alpha 2" }] }),
    );
    expect(run.response.results[0]).toMatchObject({
      status: "failed",
      error: "save_failed",
    });
  });
});

describe("updateGamesBatch covers (AC-7, AC-8)", () => {
  it("uploads under the new name and trashes the old file after the save", async () => {
    const fake = fakeClient({
      answers: {
        1: {
          status: "updated",
          game_name: "Pinocchio",
          changed: ["name", "cover_path"],
          unknown_categories: [],
          kept_groups: [],
          old_cover_path: "old.webp",
        },
      },
    });
    const run = await updateGamesBatch(
      fake.admin,
      request({
        games: [
          {
            game_id: 1,
            name: "Pinocchio",
            cover_base64: WEBP,
            cover_tint: "#ABCDEF",
          },
        ],
      }),
    );
    expect(fake.uploads).toEqual(["covers/pinocchio.webp"]);
    expect(fake.calls[0]).toMatchObject({
      p_cover_path: "pinocchio.webp",
      p_cover_tint: "#abcdef",
    });
    expect(fake.trashRows).toEqual([
      { path: "old.webp", game_id: 1, trashed_by: null },
    ]);
    expect(fake.moved).toEqual(["old.webp"]);
    expect(run.response.results[0]?.name).toBe("Pinocchio");
  });

  it("names the file after the saved name when no name is sent", async () => {
    const fake = fakeClient({});
    await updateGamesBatch(
      fake.admin,
      request({ games: [{ game_id: 2, cover_base64: WEBP }] }),
    );
    expect(fake.uploads).toEqual(["covers/beta.webp"]);
  });

  it("fails with upload_failed and never calls the function", async () => {
    const fake = fakeClient({ failUpload: true });
    const run = await updateGamesBatch(
      fake.admin,
      request({ games: [{ game_id: 1, cover_base64: WEBP }] }),
    );
    expect(run.response.results[0]).toMatchObject({ error: "upload_failed" });
    expect(fake.calls).toEqual([]);
  });

  it("removes the upload when the save fails", async () => {
    const fake = fakeClient({ rpcThrows: true });
    await updateGamesBatch(
      fake.admin,
      request({ games: [{ game_id: 1, cover_base64: WEBP }] }),
    );
    expect(fake.removed).toEqual(["covers/alpha.webp"]);
  });
});

describe("updateGamesBatch dry run (AC-14)", () => {
  it("uploads nothing, trashes nothing, and reports the would be result", async () => {
    const fake = fakeClient({
      answers: {
        1: {
          status: "updated",
          game_name: "Alpha",
          changed: ["cover_path"],
          unknown_categories: [],
          kept_groups: [],
          old_cover_path: "old.webp",
        },
      },
    });
    const run = await updateGamesBatch(
      fake.admin,
      request({ dry_run: true, games: [{ game_id: 1, cover_base64: WEBP }] }),
    );
    expect(run.response.dry_run).toBe(true);
    expect(run.response.results[0]).toMatchObject({ status: "updated" });
    expect(run.changed).toBe(false);
    expect(fake.uploads).toEqual([]);
    expect(fake.trashRows).toEqual([]);
    expect(fake.calls[0]).toMatchObject({ p_dry_run: true });
  });
});
