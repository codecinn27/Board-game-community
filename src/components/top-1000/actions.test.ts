import { beforeEach, describe, expect, it, vi } from "vitest";

// Spec 0024, AC-7: the Server Action refuses bad input before any read.

const mocks = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock("@/lib/games/top-1000", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  getTopGamesBlock: mocks.read,
}));

import { loadTopGames } from "./actions";

beforeEach(() => {
  mocks.read.mockReset();
  mocks.read.mockResolvedValue({ rows: [], hasMore: false });
});

describe("loadTopGames", () => {
  it("reads a real block", async () => {
    expect(await loadTopGames("en", 50)).toEqual({
      ok: true,
      block: { games: [], hasMore: false },
    });
    expect(mocks.read).toHaveBeenCalledWith(50);
  });

  it.each([25, 50.5, Number.NaN, 1000, -50, "50"])(
    "refuses offset %s without a read",
    async (offset) => {
      expect(await loadTopGames("en", offset as number)).toEqual({ ok: false });
      expect(mocks.read).not.toHaveBeenCalled();
    },
  );

  it("refuses an unknown language without a read", async () => {
    expect(await loadTopGames("fr", 0)).toEqual({ ok: false });
    expect(mocks.read).not.toHaveBeenCalled();
  });

  it("answers not ok when the read fails", async () => {
    mocks.read.mockRejectedValue(new Error("boom"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await loadTopGames("zh", 0)).toEqual({ ok: false });
  });
});
