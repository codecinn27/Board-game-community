import { describe, expect, it } from "vitest";
import {
  EMPTY_REVIEW_PICKS,
  isReviewFiltering,
  parseReviewPicks,
  reviewHref,
  reviewMatchIds,
  reviewPickCount,
  type ReviewSearchRow,
} from "./review-filter";

const MECHANICS = ["bluffing", "dice-rolling", "set-collection"];

function row(overrides: Partial<ReviewSearchRow>): ReviewSearchRow {
  return {
    id: 1,
    name: "Game",
    nameZh: null,
    playersMin: 2,
    playersMax: 4,
    mechanics: [],
    ...overrides,
  };
}

const ROWS: ReviewSearchRow[] = [
  row({
    id: 1,
    name: "Ticket to Ride: Europe",
    nameZh: "铁路环游欧洲",
    playersMin: 2,
    playersMax: 5,
    mechanics: ["set-collection"],
  }),
  row({
    id: 2,
    name: "Spicy",
    nameZh: "辣味猫咪",
    playersMin: 2,
    playersMax: 6,
    mechanics: ["bluffing"],
  }),
  row({
    id: 3,
    name: "Flip 7",
    playersMin: 3,
    playersMax: 18,
    mechanics: [],
  }),
  row({ id: 4, name: "No Count", playersMin: null, playersMax: null }),
];

function ids(picks: Partial<typeof EMPTY_REVIEW_PICKS>): number[] {
  return reviewMatchIds(ROWS, { ...EMPTY_REVIEW_PICKS, ...picks });
}

describe("parseReviewPicks", () => {
  it("reads the search, the player range, and known mechanics (AC-41)", () => {
    const params = new URLSearchParams(
      "q=spicy&players=3-5&mechanic=bluffing,unknown,set-collection",
    );
    expect(parseReviewPicks(params, MECHANICS)).toEqual({
      q: "spicy",
      players: [3, 5],
      mechanics: ["bluffing", "set-collection"],
    });
  });

  it("ignores invalid values and the shelf's other filters", () => {
    const params = new URLSearchParams(
      "players=5-3&time=30-60&owner=x&feel=strategy",
    );
    expect(parseReviewPicks(params, MECHANICS)).toEqual(EMPTY_REVIEW_PICKS);
  });

  it("caps the search at 100 characters", () => {
    const params = new URLSearchParams(`q=${"a".repeat(150)}`);
    expect(parseReviewPicks(params, MECHANICS).q).toHaveLength(100);
  });
});

describe("reviewMatchIds", () => {
  it("returns every row, in order, when nothing is picked", () => {
    expect(ids({})).toEqual([1, 2, 3, 4]);
  });

  it("finds a name in either language, ignoring case and punctuation (AC-40)", () => {
    expect(ids({ q: "ticket to ride europe" })).toEqual([1]);
    expect(ids({ q: "TICKET-TO" })).toEqual([1]);
    expect(ids({ q: "辣味" })).toEqual([2]);
  });

  it("keeps a game whose player range overlaps the pick (AC-40)", () => {
    expect(ids({ players: [6, 10] })).toEqual([2, 3]);
    expect(ids({ players: [1, 1] })).toEqual([]);
  });

  it("drops games with no player count once players are picked", () => {
    expect(ids({ players: [1, 20] })).not.toContain(4);
  });

  it("keeps a game with any of the picked mechanics (AC-40)", () => {
    expect(ids({ mechanics: ["bluffing", "set-collection"] })).toEqual([1, 2]);
    expect(ids({ mechanics: ["dice-rolling"] })).toEqual([]);
  });

  it("needs every filter to pass together", () => {
    expect(ids({ q: "spicy", mechanics: ["set-collection"] })).toEqual([]);
    expect(ids({ players: [5, 5], mechanics: ["bluffing"] })).toEqual([2]);
  });
});

describe("reviewPickCount and isReviewFiltering", () => {
  it("counts the player range once and each mechanic, never the search", () => {
    expect(
      reviewPickCount({
        q: "spicy",
        players: [2, 4],
        mechanics: ["bluffing", "dice-rolling"],
      }),
    ).toBe(3);
  });

  it("treats blank or punctuation only search as no filter", () => {
    expect(isReviewFiltering({ ...EMPTY_REVIEW_PICKS, q: " - " })).toBe(false);
    expect(isReviewFiltering({ ...EMPTY_REVIEW_PICKS, q: "a" })).toBe(true);
    expect(
      isReviewFiltering({ ...EMPTY_REVIEW_PICKS, mechanics: ["bluffing"] }),
    ).toBe(true);
  });
});

describe("reviewHref", () => {
  it("keeps the tab and the picks, and drops shown (AC-42)", () => {
    expect(
      reviewHref("done", {
        q: "spicy",
        players: [3, 5],
        mechanics: ["bluffing", "set-collection"],
      }),
    ).toEqual({
      pathname: "/admin/review",
      query: {
        tab: "done",
        q: "spicy",
        players: "3-5",
        mechanic: "bluffing,set-collection",
      },
    });
  });

  it("is the bare page with no picks on To review", () => {
    expect(reviewHref("todo", EMPTY_REVIEW_PICKS)).toEqual({
      pathname: "/admin/review",
      query: {},
    });
  });

  it("adds shown for Show more", () => {
    expect(reviewHref("todo", EMPTY_REVIEW_PICKS, 60).query).toEqual({
      shown: "60",
    });
  });
});
