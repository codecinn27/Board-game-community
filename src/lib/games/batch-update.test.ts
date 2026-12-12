import { describe, expect, it } from "vitest";
import { parseUpdateGame, parseUpdateRequest } from "./batch-update";

// A tiny valid WebP header: "RIFF" + size + "WEBP".
const WEBP = Buffer.from([
  0x52, 0x49, 0x46, 0x46, 0x10, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56,
  0x50, 0x38, 0x20,
]).toString("base64");

function ok(raw: unknown) {
  const result = parseUpdateGame(raw, 0);
  if (!result.ok) throw new Error(`expected ok, got ${JSON.stringify(result)}`);
  return result.game;
}

function bad(raw: unknown) {
  const result = parseUpdateGame(raw, 0);
  if (result.ok) throw new Error("expected a failure");
  return result;
}

describe("parseUpdateGame game_id (AC-3)", () => {
  it("accepts a number or a string of digits", () => {
    expect(ok({ game_id: 12 }).gameId).toBe(12);
    expect(ok({ game_id: " 12 " }).gameId).toBe(12);
  });

  it("fails a missing or blank id with gameIdRequired", () => {
    for (const game_id of [undefined, null, "", "  "]) {
      const result = bad({ game_id });
      expect(result).toMatchObject({
        error: "invalid_fields",
        fields: { game_id: "gameIdRequired" },
      });
    }
  });

  it("fails anything else with notWholeNumber", () => {
    for (const game_id of [1.5, "1.5", true, "abc", 0, -3, []]) {
      expect(bad({ game_id })).toMatchObject({
        fields: { game_id: "notWholeNumber" },
      });
    }
  });
});

describe("parseUpdateGame key presence (AC-3)", () => {
  it("sends only the keys the object holds", () => {
    const game = ok({ game_id: 1, description_zh: " 中文 ", no: 4 });
    expect(game.fields).toEqual({ description_zh: "中文" });
  });

  it("treats null as a present key that clears text and numbers", () => {
    const game = ok({
      game_id: 1,
      name_zh: null,
      description: null,
      description_zh: "",
      players_min: null,
      play_time_max: "",
    });
    expect(game.fields).toEqual({
      name_zh: null,
      description: null,
      description_zh: null,
      players_min: null,
      play_time_max: null,
    });
  });
});

describe("parseUpdateGame text and numbers (AC-4)", () => {
  it("refuses a null or blank name", () => {
    expect(bad({ game_id: 1, name: null })).toMatchObject({
      fields: { name: "nameRequired" },
    });
    expect(bad({ game_id: 1, name: "  " })).toMatchObject({
      fields: { name: "nameRequired" },
    });
  });

  it("applies the Add form rules to a sent name", () => {
    expect(bad({ game_id: 1, name: "!!!" })).toMatchObject({
      fields: { name: "nameSymbols" },
    });
    expect(bad({ game_id: 1, name: "a".repeat(201) })).toMatchObject({
      fields: { name: "nameLong" },
    });
    expect(bad({ game_id: 1, name: 5 })).toMatchObject({
      fields: { name: "notString" },
    });
    expect(ok({ game_id: 1, name: " Pinocchio " }).fields).toEqual({
      name: "Pinocchio",
    });
  });

  it("checks the Chinese fields", () => {
    expect(bad({ game_id: 1, name_zh: "a".repeat(201) })).toMatchObject({
      fields: { name_zh: "nameZhLong" },
    });
    expect(bad({ game_id: 1, name_zh: "..." })).toMatchObject({
      fields: { name_zh: "nameZhSymbols" },
    });
    expect(bad({ game_id: 1, description_zh: "a".repeat(4001) })).toMatchObject(
      { fields: { description_zh: "descriptionZhLong" } },
    );
    expect(bad({ game_id: 1, description: "a".repeat(4001) })).toMatchObject({
      fields: { description: "descriptionLong" },
    });
  });

  it("checks numbers, ranges, and order within the request", () => {
    expect(bad({ game_id: 1, players_min: 4.5 })).toMatchObject({
      fields: { players_min: "notWholeNumber" },
    });
    expect(bad({ game_id: 1, players_max: 100 })).toMatchObject({
      fields: { players_max: "playersWhole" },
    });
    expect(bad({ game_id: 1, play_time_min: 0 })).toMatchObject({
      fields: { play_time_min: "playTimeWhole" },
    });
    expect(bad({ game_id: 1, players_min: 5, players_max: 2 })).toMatchObject({
      fields: { players_max: "playersOrder" },
    });
    expect(
      bad({ game_id: 1, play_time_min: "90", play_time_max: 30 }),
    ).toMatchObject({ fields: { play_time_max: "playTimeOrder" } });
    expect(ok({ game_id: 1, players_max: "4 " }).fields).toEqual({
      players_max: 4,
    });
  });

  it("does not report an error for a key that was not sent", () => {
    expect(ok({ game_id: 1, players_min: 3 }).fields).toEqual({
      players_min: 3,
    });
  });
});

describe("parseUpdateGame tags (AC-6)", () => {
  it("replaces a group, cleans slugs, and keeps a null group out", () => {
    const game = ok({
      game_id: 1,
      feels: [" Party-Games ", "party-games", ""],
      themes: [],
      mechanics: null,
    });
    expect(game.fields).toEqual({ feels: ["party-games"], themes: [] });
  });

  it("fails a bad list", () => {
    expect(bad({ game_id: 1, feels: "party-games" })).toMatchObject({
      fields: { feels: "notString" },
    });
    expect(bad({ game_id: 1, themes: [1] })).toMatchObject({
      fields: { themes: "notString" },
    });
    expect(
      bad({
        game_id: 1,
        mechanics: Array.from({ length: 31 }, (_, i) => `m${i}`),
      }),
    ).toMatchObject({ fields: { mechanics: "tooManyCategories" } });
  });
});

describe("parseUpdateGame cover (AC-7, AC-8)", () => {
  it("keeps the cover when none is sent", () => {
    for (const cover_base64 of [undefined, null, "", "   "]) {
      expect(ok({ game_id: 1, cover_base64 }).cover).toBeNull();
    }
  });

  it("decodes a valid cover and uses a valid tint", () => {
    const game = ok({
      game_id: 1,
      cover_base64: `data:image/webp;base64,${WEBP}`,
      cover_tint: "#ABCDEF",
    });
    expect(game.cover?.kind).toBe("webp");
    expect(game.coverTint).toBe("#abcdef");
    expect(game.tintIgnored).toBe(false);
  });

  it("flags a bad tint and a tint with no cover", () => {
    expect(
      ok({ game_id: 1, cover_base64: WEBP, cover_tint: "red" }),
    ).toMatchObject({ coverTint: null, tintIgnored: true });
    expect(ok({ game_id: 1, cover_tint: "#abcdef" })).toMatchObject({
      coverTint: null,
      tintIgnored: true,
    });
  });

  it("fails junk with cover_invalid and a non string with notString", () => {
    expect(bad({ game_id: 1, cover_base64: "not base64!" })).toMatchObject({
      error: "cover_invalid",
    });
    expect(bad({ game_id: 1, cover_base64: 5 })).toMatchObject({
      error: "invalid_fields",
      fields: { cover_base64: "notString" },
    });
  });
});

describe("parseUpdateRequest (AC-2, AC-9)", () => {
  const body = (value: unknown) => JSON.stringify(value);

  it("refuses bad bodies with 400", () => {
    for (const text of [
      "{",
      "[]",
      body({ games: "x" }),
      body({ games: [] }),
      body({ dry_run: "yes", games: [{ game_id: 1 }] }),
      body({
        games: Array.from({ length: 11 }, (_, i) => ({ game_id: i + 1 })),
      }),
    ]) {
      expect(parseUpdateRequest(text)).toMatchObject({
        ok: false,
        status: 400,
        error: "invalid_request",
      });
    }
  });

  it("refuses a body over the cap with 413", () => {
    expect(parseUpdateRequest("x".repeat(4_000_001))).toMatchObject({
      ok: false,
      status: 413,
    });
  });

  it("needs no email and reads dry_run", () => {
    const parsed = parseUpdateRequest(
      body({ dry_run: true, games: [{ game_id: 1, name: "A" }] }),
    );
    expect(parsed).toMatchObject({ ok: true, request: { dryRun: true } });
  });

  it("fails a repeated game_id after the first", () => {
    const parsed = parseUpdateRequest(
      body({ games: [{ game_id: 3 }, { game_id: "3" }, { game_id: 4 }] }),
    );
    if (!parsed.ok) throw new Error("expected ok");
    expect(parsed.request.games.map((g) => g.ok)).toEqual([true, false, true]);
    expect(parsed.request.games[1]).toMatchObject({
      error: "duplicate_game_id",
      gameId: 3,
    });
  });
});
