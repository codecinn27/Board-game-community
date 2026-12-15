import { describe, expect, it } from "vitest";
import { parseBatchGame } from "./batch";
import { parseUpdateGame } from "./batch-update";

// `bgg_id` and `bgg_rank` on batch add and batch update.

function added(raw: object) {
  const result = parseBatchGame({ name: "Brass", ...raw }, 0);
  if (!result.ok) throw new Error(JSON.stringify(result));
  return result.game;
}

function sent(raw: object) {
  const result = parseUpdateGame({ game_id: 1, ...raw }, 0);
  if (!result.ok) throw new Error(JSON.stringify(result));
  return result.game.fields;
}

describe("batch add bgg numbers", () => {
  it("reads numbers and digit strings", () => {
    expect(added({ bgg_id: 224517, bgg_rank: " 1 " })).toMatchObject({
      bggId: 224517,
      bggRank: 1,
    });
  });

  it("reads missing, null, and blank as none", () => {
    for (const raw of [{}, { bgg_id: null, bgg_rank: "" }]) {
      expect(added(raw)).toMatchObject({ bggId: null, bggRank: null });
    }
  });

  it("refuses anything that is not a whole number from 1", () => {
    for (const value of [0, -1, 1.5, "abc", "1e3", true, 2_147_483_648]) {
      expect(
        parseBatchGame({ name: "Brass", bgg_id: value, bgg_rank: value }, 0),
      ).toMatchObject({
        ok: false,
        fields: { bgg_id: "notWholeNumber", bgg_rank: "notWholeNumber" },
      });
    }
  });
});

describe("batch update bgg numbers", () => {
  it("sends only the keys that were sent", () => {
    expect(sent({ bgg_rank: 5 })).toEqual({ bgg_rank: 5 });
    expect(sent({ bgg_id: "13" })).toEqual({ bgg_id: 13 });
    expect(sent({})).toEqual({});
  });

  it("clears with null or blank", () => {
    expect(sent({ bgg_id: null, bgg_rank: "" })).toEqual({
      bgg_id: null,
      bgg_rank: null,
    });
  });

  it("refuses a bad value", () => {
    expect(parseUpdateGame({ game_id: 1, bgg_rank: 0 }, 0)).toMatchObject({
      ok: false,
      fields: { bgg_rank: "notWholeNumber" },
    });
  });
});
