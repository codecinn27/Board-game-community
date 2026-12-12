import { beforeEach, describe, expect, it, vi } from "vitest";

// The delete Server Action (spec 0013 amendment, AC-35, AC-36, AC-38). The
// policy and the cascades are covered by pgTAP (15_delete_game); these tests
// cover the order of steps around them, with the Supabase clients faked.

vi.mock("server-only", () => ({}));

const checkSuperAdmin = vi.fn();
vi.mock("@/lib/auth/member-check", () => ({
  checkAdmin: vi.fn(),
  checkSuperAdmin: () => checkSuperAdmin(),
}));

const revalidateGames = vi.fn();
vi.mock("@/lib/games/cache", () => ({
  revalidateGames: () => revalidateGames(),
}));

// The super admin's own session: delete().eq().select().maybeSingle().
const deleteRow = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: (table: string) => ({
      delete: () => ({
        eq: (column: string, value: unknown) => ({
          select: () => ({
            maybeSingle: () => deleteRow(table, column, value),
          }),
        }),
      }),
    }),
  }),
}));

// The admin client: the shared cover count, the trash row, and the file move.
const countShared = vi.fn();
const insertTrash = vi.fn();
const deleteTrash = vi.fn();
const move = vi.fn();
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    storage: {
      from: (bucket: string) => ({
        move: (from: string, to: string, options: unknown) =>
          move(bucket, from, to, options),
      }),
    },
    from: (table: string) =>
      table === "games"
        ? {
            select: () => ({
              eq: (column: string, value: unknown) =>
                countShared(column, value),
            }),
          }
        : {
            insert: (values: unknown) => ({
              select: () => ({ single: () => insertTrash(values) }),
            }),
            delete: () => ({
              eq: (column: string, value: unknown) =>
                deleteTrash(column, value),
            }),
          },
  }),
}));

import { deleteGame } from "./actions";

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  checkSuperAdmin.mockResolvedValue({ status: "superAdmin", id: "sue" });
  deleteRow.mockResolvedValue({
    data: { id: 5, cover_path: "old.webp" },
    error: null,
  });
  countShared.mockResolvedValue({ count: 0, error: null });
  insertTrash.mockResolvedValue({ data: { id: 9 }, error: null });
  move.mockResolvedValue({ error: null });
});

describe("deleteGame", () => {
  it("deletes the game, clears the cache, and moves the cover to the bin", async () => {
    expect(await deleteGame(5)).toEqual({ status: "ok" });
    expect(deleteRow).toHaveBeenCalledWith("games", "id", 5);
    expect(revalidateGames).toHaveBeenCalledTimes(1);
    expect(countShared).toHaveBeenCalledWith("cover_path", "old.webp");
    expect(insertTrash).toHaveBeenCalledWith({
      path: "old.webp",
      game_id: 5,
      trashed_by: "sue",
    });
    expect(move).toHaveBeenCalledWith("covers", "old.webp", "old.webp", {
      destinationBucket: "covers-trash",
    });
  });

  it("refuses anyone but the active super admin before touching the database", async () => {
    checkSuperAdmin.mockResolvedValue({ status: "forbidden" });
    expect(await deleteGame(5)).toEqual({ status: "forbidden" });
    checkSuperAdmin.mockResolvedValue({ status: "guest" });
    expect(await deleteGame(5)).toEqual({ status: "forbidden" });
    expect(deleteRow).not.toHaveBeenCalled();
  });

  it("answers notFound for a game that is already gone, and touches no file", async () => {
    deleteRow.mockResolvedValue({ data: null, error: null });
    expect(await deleteGame(5)).toEqual({ status: "notFound" });
    expect(revalidateGames).not.toHaveBeenCalled();
    expect(move).not.toHaveBeenCalled();
  });

  it("answers notFound for an id that cannot be a game", async () => {
    expect(await deleteGame(0)).toEqual({ status: "notFound" });
    expect(await deleteGame(1.5)).toEqual({ status: "notFound" });
    expect(checkSuperAdmin).not.toHaveBeenCalled();
  });

  it("answers error when the delete fails, and keeps the cover", async () => {
    deleteRow.mockResolvedValue({ data: null, error: { code: "XX000" } });
    expect(await deleteGame(5)).toEqual({ status: "error" });
    expect(move).not.toHaveBeenCalled();
  });

  it("leaves a cover alone when another game still uses it", async () => {
    countShared.mockResolvedValue({ count: 1, error: null });
    expect(await deleteGame(5)).toEqual({ status: "ok" });
    expect(insertTrash).not.toHaveBeenCalled();
    expect(move).not.toHaveBeenCalled();
  });

  it("leaves the cover alone when the shared check fails, and still answers ok", async () => {
    countShared.mockResolvedValue({ count: null, error: { code: "XX000" } });
    expect(await deleteGame(5)).toEqual({ status: "ok" });
    expect(move).not.toHaveBeenCalled();
  });

  it("keeps the delete when moving the cover fails", async () => {
    move.mockResolvedValue({ error: { message: "nope" } });
    expect(await deleteGame(5)).toEqual({ status: "ok" });
    expect(deleteTrash).toHaveBeenCalledWith("id", 9);
  });

  it("moves nothing for a game with no cover", async () => {
    deleteRow.mockResolvedValue({
      data: { id: 5, cover_path: null },
      error: null,
    });
    expect(await deleteGame(5)).toEqual({ status: "ok" });
    expect(countShared).not.toHaveBeenCalled();
    expect(move).not.toHaveBeenCalled();
  });
});
