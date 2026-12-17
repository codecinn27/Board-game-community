import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type SupabaseClient } from "@supabase/supabase-js";
import { type Database } from "@/lib/supabase/database.types";
import { parseBatchRequest, type BatchRequest } from "./batch";
import { COVER_CACHE_SECONDS } from "./cover-image";
import {
  addGamesBatch,
  COVER_NAME_TRIES,
  coverPathFor,
  coverSlug,
  isNameTaken,
} from "./batch-run";

// Spec 0020, AC-4 to AC-12 and AC-16, against a fake client that follows the
// rules of `batch_add_game` (the real function has its own pgTAP tests).

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]).toString(
  "base64",
);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]).toString(
  "base64",
);
const MEMBER = "00000000-0000-0000-0000-0000000000a1";

type Game = {
  id: number;
  norm: string;
  normZh: string | null;
  cover: string | null;
};
type Args = Record<string, unknown>;

const norm = (text: string) =>
  text.toLowerCase().replace(/[\p{P}\p{S}\s]/gu, "");

function fakeClient(options: {
  member?: string | null;
  games?: Game[];
  failUpload?: boolean;
  failSaveFor?: string;
  /** File names already in the bucket. */
  stored?: string[];
  /** File names in the recycle bin (`cover_trash`). */
  binned?: string[];
  binFails?: boolean;
}) {
  const games = [...(options.games ?? [])];
  const stored = new Set(options.stored ?? []);
  const binned = new Set(options.binned ?? []);
  const uploads: string[] = [];
  const uploadOptions: Record<string, unknown>[] = [];
  /** Every name tried, including refused ones. */
  const attempts: string[] = [];
  const removed: string[] = [];
  const calls: Args[] = [];
  let nextId = 100;

  function addGame(args: Args) {
    calls.push(args);
    const name = String(args.p_name);
    if (options.failSaveFor === name) {
      return { data: null, error: { code: "XX000", message: `boom ${name}` } };
    }
    const zh = typeof args.p_name_zh === "string" ? norm(args.p_name_zh) : null;
    const cover =
      typeof args.p_cover_path === "string" ? args.p_cover_path : null;
    const dry = args.p_dry_run === true;
    const existing = games.find((game) => game.norm === norm(name));
    const status = args.p_member_id === null ? "exists" : "owned_existing";
    if (existing) {
      const fill = cover !== null && existing.cover === null;
      if (fill && !dry) existing.cover = cover;
      return {
        data: {
          status,
          game_id: existing.id,
          cover_filled: fill,
          unknown_categories: [],
        },
        error: null,
      };
    }
    const unknown = (args.p_themes as string[])
      .filter((slug) => slug !== "fantasy")
      .map((slug) => `themes:${slug}`);
    if (dry)
      return {
        data: { status: "created", unknown_categories: unknown },
        error: null,
      };
    nextId += 1;
    games.push({ id: nextId, norm: norm(name), normZh: zh, cover });
    return {
      data: { status: "created", game_id: nextId, unknown_categories: unknown },
      error: null,
    };
  }

  const client = {
    rpc: vi.fn(async (fn: string, args: Args) => {
      if (fn === "batch_member")
        return { data: options.member ?? null, error: null };
      return addGame(args);
    }),
    from: vi.fn(() => ({
      select: () => ({
        in: async (_column: string, paths: string[]) =>
          options.binFails
            ? { data: null, error: { message: "bin down" } }
            : {
                data: paths
                  .filter((path) => binned.has(path))
                  .map((path) => ({ path })),
                error: null,
              },
      }),
    })),
    storage: {
      from: () => ({
        upload: vi.fn(
          async (
            path: string,
            _bytes: unknown,
            options_: Record<string, unknown> = {},
          ) => {
            attempts.push(path);
            uploadOptions.push(options_);
            if (options.failUpload)
              return {
                data: null,
                error: { statusCode: "500", message: "down" },
              };
            // Storage's answer for a taken name (upsert false).
            if (stored.has(path))
              return {
                data: null,
                error: {
                  status: 400,
                  statusCode: "409",
                  message: "The resource already exists",
                },
              };
            stored.add(path);
            uploads.push(path);
            return { data: { path }, error: null };
          },
        ),
        remove: vi.fn(async (paths: string[]) => {
          removed.push(...paths);
          for (const path of paths) stored.delete(path);
          return { data: [], error: null };
        }),
      }),
    },
  };
  return {
    admin: client as unknown as SupabaseClient<Database>,
    games,
    uploads,
    removed,
    calls,
    stored,
    attempts,
    uploadOptions,
  };
}

function request(
  games: unknown[],
  over: Record<string, unknown> = {},
): BatchRequest {
  const parsed = parseBatchRequest(
    JSON.stringify({ email: "Member@Example.com", games, ...over }),
  );
  if (!parsed.ok) throw new Error("bad test request");
  return parsed.request;
}

let logs: string[];
beforeEach(() => {
  logs = [];
  const keep = (...parts: unknown[]) => {
    logs.push(parts.map(String).join(" "));
  };
  vi.spyOn(console, "warn").mockImplementation(keep);
  vi.spyOn(console, "info").mockImplementation(keep);
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("addGamesBatch", () => {
  it("creates new games for a matched member (AC-4, AC-5, AC-11)", async () => {
    const fake = fakeClient({ member: MEMBER });
    const run = await addGamesBatch(
      fake.admin,
      request([
        { name: "Brass", cover_base64: JPEG, cover_tint: "#AABBCC" },
        { name: "Azul" },
      ]),
    );
    expect(run.response.member).toBe("matched");
    expect(run.response.summary).toEqual({
      created: 2,
      owned_existing: 0,
      exists: 0,
      failed: 0,
    });
    expect(run.response.results.map((r) => r.status)).toEqual([
      "created",
      "created",
    ]);
    expect(run.response.results[0]).toMatchObject({
      index: 0,
      name: "Brass",
      game_id: 101,
      warnings: [],
    });
    expect(run.changed).toBe(true);
    expect(fake.uploads).toHaveLength(1);
    expect(fake.uploads[0]).toBe("brass.jpg");
    expect(fake.calls[0]).toMatchObject({
      p_member_id: MEMBER,
      p_cover_path: fake.uploads[0],
      p_cover_tint: "#aabbcc",
      p_dry_run: false,
    });
    // The member is looked up once, before the games.
    expect(fake.admin.rpc).toHaveBeenNthCalledWith(1, "batch_member", {
      p_email: "Member@Example.com",
    });
    expect(
      vi
        .mocked(fake.admin.rpc)
        .mock.calls.filter(([fn]) => fn === "batch_member"),
    ).toHaveLength(1);
  });

  it("makes no copy on a retry or a repeat in the same batch (AC-6)", async () => {
    const fake = fakeClient({ member: MEMBER });
    const first = await addGamesBatch(
      fake.admin,
      request([{ name: "Brass" }, { name: "brass!" }]),
    );
    expect(first.response.results.map((r) => r.status)).toEqual([
      "created",
      "owned_existing",
    ]);
    const again = await addGamesBatch(fake.admin, request([{ name: "Brass" }]));
    expect(again.response.results[0]).toMatchObject({
      status: "owned_existing",
      game_id: 101,
    });
    expect(fake.games).toHaveLength(1);
  });

  it("reports exists for an unmatched email (AC-4, AC-6)", async () => {
    const fake = fakeClient({
      games: [{ id: 5, norm: "azul", normZh: null, cover: "a.webp" }],
    });
    const run = await addGamesBatch(fake.admin, request([{ name: "Azul" }]));
    expect(run.response.member).toBe("unmatched");
    expect(run.response.results[0]).toMatchObject({
      status: "exists",
      game_id: 5,
      cover_filled: false,
    });
    expect(fake.calls[0]).toMatchObject({
      p_member_id: null,
      p_email: "Member@Example.com",
    });
    expect(run.changed).toBe(false);
  });

  it("removes an upload the game does not use (AC-7, AC-9)", async () => {
    const fake = fakeClient({
      games: [{ id: 5, norm: "azul", normZh: null, cover: "a.webp" }],
    });
    await addGamesBatch(
      fake.admin,
      request([{ name: "Azul", cover_base64: JPEG }]),
    );
    expect(fake.uploads).toHaveLength(1);
    expect(fake.removed).toEqual(fake.uploads);
  });

  it("keeps an upload that fills an empty cover (AC-7)", async () => {
    const fake = fakeClient({
      games: [{ id: 5, norm: "azul", normZh: null, cover: null }],
    });
    const run = await addGamesBatch(
      fake.admin,
      request([{ name: "Azul", cover_base64: JPEG }]),
    );
    expect(run.response.results[0]).toMatchObject({
      status: "exists",
      cover_filled: true,
    });
    expect(fake.removed).toEqual([]);
    expect(run.changed).toBe(true);
  });

  it("keeps going after failures and only counts what ran (AC-3, AC-8, AC-11)", async () => {
    const fake = fakeClient({ member: MEMBER });
    const run = await addGamesBatch(
      fake.admin,
      request([
        { name: "Png", cover_base64: PNG },
        { name: "Bad", players_min: 5, players_max: 2 },
        { name: "Good" },
      ]),
    );
    const [png, bad, good] = run.response.results;
    expect(png).toMatchObject({ status: "failed", error: "cover_invalid" });
    expect(bad).toMatchObject({
      status: "failed",
      error: "invalid_fields",
      fields: { players_max: "playersOrder" },
    });
    expect(good).toMatchObject({ status: "created" });
    expect(run.response.summary).toEqual({
      created: 1,
      owned_existing: 0,
      exists: 0,
      failed: 2,
    });
    // Invalid games never reach the database.
    expect(fake.calls.map((args) => args.p_name)).toEqual(["Good"]);
  });

  it("fails upload_failed without saving (AC-9)", async () => {
    const fake = fakeClient({ failUpload: true });
    const run = await addGamesBatch(
      fake.admin,
      request([{ name: "A", cover_base64: JPEG }]),
    );
    expect(run.response.results[0]).toMatchObject({
      status: "failed",
      error: "upload_failed",
    });
    expect(fake.calls).toHaveLength(0);
  });

  it("fails save_failed, removes the upload, and logs only the code (AC-9, AC-16)", async () => {
    const fake = fakeClient({ failSaveFor: "Secret Game" });
    const run = await addGamesBatch(
      fake.admin,
      request([{ name: "Secret Game", cover_base64: JPEG }]),
    );
    expect(run.response.results[0]).toMatchObject({
      status: "failed",
      error: "save_failed",
    });
    expect(fake.removed).toEqual(fake.uploads);
    const line = logs.join("\n");
    expect(line).toContain("index=0 error=save_failed code=XX000");
    expect(line).not.toContain("Secret");
    expect(line).not.toContain("boom");
    expect(line.toLowerCase()).not.toContain("member@example.com");
  });

  it("adds warnings without changing the status (AC-8, AC-10)", async () => {
    const fake = fakeClient({ member: MEMBER });
    const run = await addGamesBatch(
      fake.admin,
      request([
        { name: "A", cover_tint: "red", themes: ["fantasy", "space-opera"] },
      ]),
    );
    expect(run.response.results[0]).toMatchObject({
      status: "created",
      warnings: [
        { code: "tint_ignored" },
        { code: "unknown_categories", slugs: ["themes:space-opera"] },
      ],
    });
  });
});

describe("dry run (AC-12)", () => {
  it("uploads nothing, writes nothing, and reports the real statuses", async () => {
    const fake = fakeClient({
      member: MEMBER,
      games: [{ id: 5, norm: "azul", normZh: null, cover: null }],
    });
    const run = await addGamesBatch(
      fake.admin,
      request(
        [
          { name: "Brass", name_zh: "工业" },
          { name: "Brass!", cover_base64: JPEG },
          { name: "Other", name_zh: "工业" },
          { name: "Azul", cover_base64: JPEG },
        ],
        { dry_run: true },
      ),
    );
    expect(run.response.dry_run).toBe(true);
    expect(
      run.response.results.map((r) => [
        r.status,
        r.error ?? r.cover_filled ?? null,
      ]),
    ).toEqual([
      ["created", null],
      ["owned_existing", true],
      ["created", null],
      ["owned_existing", true],
    ]);
    expect(fake.uploads).toEqual([]);
    expect(fake.removed).toEqual([]);
    expect(fake.games).toHaveLength(1);
    expect(run.changed).toBe(false);
    expect(fake.calls.every((args) => args.p_dry_run === true)).toBe(true);
  });
});

describe("cover file names", () => {
  it("builds the name part from the game name", () => {
    expect(coverSlug("Pinocchio")).toBe("pinocchio");
    expect(coverSlug("Snow White and the Eleven Dwarfs")).toBe(
      "snow-white-and-the-eleven-dwarfs",
    );
    expect(coverSlug("7 Wonders: Duel")).toBe("7-wonders-duel");
    expect(coverSlug("  Pokémon -- Café!  ")).toBe("pokemon-cafe");
    expect(coverSlug("血与刃の白蔷薇")).toBeNull();
    expect(coverSlug("!!!")).toBeNull();
    const long = coverSlug(`${"a".repeat(79)} b${"c".repeat(50)}`);
    expect(long).toBe("a".repeat(79));
  });

  it("adds the try number and the extension", () => {
    expect(coverPathFor("webp", "pinocchio")).toBe("pinocchio.webp");
    expect(coverPathFor("webp", "pinocchio", 2)).toBe("pinocchio-2.webp");
    expect(coverPathFor("jpeg", "pinocchio", 3)).toBe("pinocchio-3.jpg");
    expect(coverPathFor("webp")).toMatch(/^[0-9a-f-]{36}\.webp$/);
  });

  it("tells a taken name from other Storage errors", () => {
    expect(isNameTaken({ statusCode: "409", message: "x" })).toBe(true);
    expect(isNameTaken({ status: 409 })).toBe(true);
    expect(isNameTaken({ message: "The resource already exists" })).toBe(true);
    expect(isNameTaken({ statusCode: "500", message: "down" })).toBe(false);
    expect(isNameTaken(null)).toBe(false);
  });

  it("names a new cover after the game", async () => {
    const fake = fakeClient({ member: MEMBER });
    await addGamesBatch(
      fake.admin,
      request([{ name: "Pinocchio", cover_base64: JPEG }]),
    );
    expect(fake.uploads).toEqual(["pinocchio.jpg"]);
    expect(fake.calls[0]).toMatchObject({ p_cover_path: "pinocchio.jpg" });
  });

  it("moves on to -2, -3 when the name is taken, never overwriting", async () => {
    const fake = fakeClient({
      member: MEMBER,
      stored: ["pinocchio.jpg", "pinocchio-2.jpg"],
    });
    const run = await addGamesBatch(
      fake.admin,
      request([{ name: "Pinocchio", cover_base64: JPEG }]),
    );
    expect(run.response.results[0]).toMatchObject({ status: "created" });
    expect(fake.attempts).toEqual([
      "pinocchio.jpg",
      "pinocchio-2.jpg",
      "pinocchio-3.jpg",
    ]);
    expect(fake.uploads).toEqual(["pinocchio-3.jpg"]);
    expect(fake.calls[0]).toMatchObject({ p_cover_path: "pinocchio-3.jpg" });
  });

  it("keeps a resend safe: the extra copy is uploaded under -2 and removed", async () => {
    const fake = fakeClient({ member: MEMBER });
    const body = [{ name: "Pinocchio", cover_base64: JPEG }];
    await addGamesBatch(fake.admin, request(body));
    const again = await addGamesBatch(fake.admin, request(body));
    expect(again.response.results[0]).toMatchObject({
      status: "owned_existing",
      cover_filled: false,
    });
    expect(fake.uploads).toEqual(["pinocchio.jpg", "pinocchio-2.jpg"]);
    expect(fake.removed).toEqual(["pinocchio-2.jpg"]);
    expect([...fake.stored]).toEqual(["pinocchio.jpg"]);
  });

  it("uses a random id for a name with no Latin letters or digits", async () => {
    const fake = fakeClient({ member: MEMBER });
    await addGamesBatch(
      fake.admin,
      request([{ name: "血与刃の白蔷薇", cover_base64: JPEG }]),
    );
    expect(fake.uploads).toHaveLength(1);
    expect(fake.uploads[0]).toMatch(/^[0-9a-f-]{36}\.jpg$/);
  });

  // Option A of the cover cost plan: a cached copy lives as long as the bin.
  it("skips a name that is still in the recycle bin", async () => {
    const fake = fakeClient({ member: MEMBER, binned: ["azul.jpg"] });
    await addGamesBatch(
      fake.admin,
      request([{ name: "Azul", cover_base64: JPEG }]),
    );
    expect(fake.attempts).not.toContain("azul.jpg");
    expect(fake.uploads).toEqual(["azul-2.jpg"]);
  });

  it("uses a random id when the recycle bin cannot be read", async () => {
    const fake = fakeClient({ member: MEMBER, binFails: true });
    await addGamesBatch(
      fake.admin,
      request([{ name: "Azul", cover_base64: JPEG }]),
    );
    expect(fake.uploads).toHaveLength(1);
    expect(fake.uploads[0]).toMatch(/^[0-9a-f-]{36}\.jpg$/);
  });

  it("uploads with the 30 day cache header", async () => {
    const fake = fakeClient({ member: MEMBER });
    await addGamesBatch(
      fake.admin,
      request([{ name: "Azul", cover_base64: JPEG }]),
    );
    expect(fake.uploadOptions[0]).toMatchObject({
      cacheControl: String(COVER_CACHE_SECONDS),
      upsert: false,
    });
  });

  it("falls back to a random id when every numbered name is taken", async () => {
    const taken = Array.from({ length: COVER_NAME_TRIES }, (_, i) =>
      coverPathFor("jpeg", "azul", i + 1),
    );
    const fake = fakeClient({ member: MEMBER, stored: taken });
    await addGamesBatch(
      fake.admin,
      request([{ name: "Azul", cover_base64: JPEG }]),
    );
    expect(fake.uploads).toHaveLength(1);
    expect(fake.uploads[0]).toMatch(/^[0-9a-f-]{36}\.jpg$/);
  });

  it("fails upload_failed on another Storage error without trying more names", async () => {
    const fake = fakeClient({ failUpload: true });
    const run = await addGamesBatch(
      fake.admin,
      request([{ name: "Azul", cover_base64: JPEG }]),
    );
    expect(run.response.results[0]).toMatchObject({ error: "upload_failed" });
    expect(fake.attempts).toEqual(["azul.jpg"]);
    expect(logs.some((line) => line.includes("code=500"))).toBe(true);
  });

  it("uploads nothing in a dry run but names the first choice", async () => {
    const fake = fakeClient({ member: MEMBER });
    await addGamesBatch(
      fake.admin,
      request([{ name: "Pinocchio", cover_base64: JPEG }], { dry_run: true }),
    );
    expect(fake.uploads).toEqual([]);
    expect(fake.calls[0]).toMatchObject({
      p_cover_path: "pinocchio.jpg",
      p_dry_run: true,
    });
  });
});
