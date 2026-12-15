import { describe, expect, it } from "vitest";
import { BGG_RANK_SHOWN_MAX, shownRank } from "./bgg-rank";

// Spec 0007 AC-23 and spec 0008 AC-23.
describe("shownRank", () => {
  it("shows ranks from 1 to 1000", () => {
    expect(shownRank(1)).toBe(1);
    expect(shownRank(200)).toBe(200);
    expect(shownRank(BGG_RANK_SHOWN_MAX)).toBe(1000);
  });

  it("shows nothing for no rank, 1001, or an odd number", () => {
    expect(shownRank(null)).toBeNull();
    expect(shownRank(undefined)).toBeNull();
    expect(shownRank(1001)).toBeNull();
    expect(shownRank(0)).toBeNull();
    expect(shownRank(-3)).toBeNull();
    expect(shownRank(2.5)).toBeNull();
    expect(shownRank(Number.NaN)).toBeNull();
  });
});
