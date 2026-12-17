import { describe, expect, it } from "vitest";
import {
  layoutFromCookies,
  parseTopLayout,
  topLayoutCookie,
} from "./top-1000-layout";
import {
  parseTopSave,
  serializeTopSave,
  type TopSave,
} from "./top-1000-storage";
import { TOP_RESTORE_MS, type TopGame } from "./top-1000-shared";

const game: TopGame = {
  id: 1,
  rank: 3,
  name: "Brass",
  subName: null,
  coverPath: null,
  coverTint: null,
  playersMin: 2,
  playersMax: 4,
  playTimeMin: 60,
  playTimeMax: 120,
  ownerCount: 1,
  avgRecommendation: null,
};

const NOW = 1_000_000;
const save = (over: Partial<TopSave> = {}): TopSave => ({
  savedAt: NOW - 1000,
  page: 3,
  games: [game],
  layout: "grid",
  scrollY: 640,
  ...over,
});
const roundTrip = (s: TopSave, now = NOW) =>
  parseTopSave(serializeTopSave(s), now);

describe("top 1000 layout cookie", () => {
  // covers: AC-5
  it("keeps list or grid and falls back to list", () => {
    expect(parseTopLayout("grid")).toBe("grid");
    expect(parseTopLayout("list")).toBe("list");
    for (const bad of [undefined, "", "Grid", "covers"]) {
      expect(parseTopLayout(bad)).toBe("list");
    }
  });

  it("writes a one year, site wide, Lax cookie", () => {
    expect(topLayoutCookie("grid")).toBe(
      "top-1000-layout=grid; Path=/; Max-Age=31536000; SameSite=Lax",
    );
  });

  it("finds the layout among other cookies", () => {
    expect(layoutFromCookies("a=1; top-1000-layout=grid; b=2")).toBe("grid");
    expect(layoutFromCookies("a=1")).toBe("list");
    expect(layoutFromCookies("")).toBe("list");
  });
});

describe("top 1000 saved list", () => {
  // covers: AC-8
  it("restores a fresh save as it was", () => {
    expect(roundTrip(save())).toEqual(save());
  });

  // covers: spec 0025, a rank range with no games is a real page
  it("restores an empty page", () => {
    expect(roundTrip(save({ games: [] }))).toEqual(save({ games: [] }));
  });

  it("ignores a save of 5 minutes or older", () => {
    expect(
      roundTrip(save({ savedAt: NOW - TOP_RESTORE_MS + 1 })),
    ).not.toBeNull();
    expect(roundTrip(save({ savedAt: NOW - TOP_RESTORE_MS }))).toBeNull();
  });

  it("ignores missing, unreadable and odd saves", () => {
    expect(parseTopSave(null, NOW)).toBeNull();
    expect(parseTopSave("{not json", NOW)).toBeNull();
    expect(parseTopSave("5", NOW)).toBeNull();
    expect(roundTrip(save({ page: 0 }))).toBeNull();
    expect(roundTrip(save({ page: 11 }))).toBeNull();
    expect(roundTrip(save({ page: 2.5 }))).toBeNull();
    expect(roundTrip(save({ scrollY: -1 }))).toBeNull();
    expect(roundTrip(save({ savedAt: NOW + 10 }))).toBeNull();
    expect(
      parseTopSave(JSON.stringify({ ...save(), layout: "covers" }), NOW),
    ).toBeNull();
    expect(
      parseTopSave(JSON.stringify({ ...save(), games: [{ id: 1 }] }), NOW),
    ).toBeNull();
  });
});
