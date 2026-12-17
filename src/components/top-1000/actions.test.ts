import { beforeEach, describe, expect, it, vi } from "vitest";

// Spec 0025: the Server Action refuses a bad page or language before any read.

const mocks = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock("@/lib/games/top-1000", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  getTopGamesPage: mocks.read,
}));

import { loadTopPage } from "./actions";

beforeEach(() => {
  mocks.read.mockReset();
  mocks.read.mockResolvedValue([]);
});

describe("loadTopPage", () => {
  it("reads a real page", async () => {
    expect(await loadTopPage("en", 3)).toEqual({
      ok: true,
      page: { page: 3, games: [] },
    });
    expect(mocks.read).toHaveBeenCalledWith(3);
  });

  it.each([0, 11, 2.5, Number.NaN, -1, "3"])(
    "refuses page %s without a read",
    async (page) => {
      expect(await loadTopPage("en", page as number)).toEqual({ ok: false });
      expect(mocks.read).not.toHaveBeenCalled();
    },
  );

  it("refuses an unknown language without a read", async () => {
    expect(await loadTopPage("fr", 1)).toEqual({ ok: false });
    expect(mocks.read).not.toHaveBeenCalled();
  });

  it("answers not ok when the read fails", async () => {
    mocks.read.mockRejectedValue(new Error("boom"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await loadTopPage("zh", 1)).toEqual({ ok: false });
  });
});
