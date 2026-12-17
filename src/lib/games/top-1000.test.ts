import { describe, expect, it } from "vitest";
import { buildTopPage, type TopRow } from "./top-1000";
import {
  isTopPage,
  parseTopPage,
  topPageRange,
  topPageRanks,
  topPageSearch,
} from "./top-1000-shared";

// Spec 0024, AC-3 and AC-4; pages from spec 0025.

function row(id: number, rank: number, extra: Partial<TopRow> = {}): TopRow {
  return {
    id,
    name: `Game ${id}`,
    name_zh: null,
    bgg_rank: rank,
    cover_path: null,
    cover_tint: null,
    players_min: 2,
    players_max: 4,
    play_time_min: 30,
    play_time_max: 60,
    owner_count: 0,
    avg_recommendation: null,
    ...extra,
  };
}

describe("isTopPage", () => {
  // covers: spec 0025, the Server Action refuses odd pages
  it("accepts the whole numbers 1 to 10 only", () => {
    for (let page = 1; page <= 10; page += 1) {
      expect(isTopPage(page)).toBe(true);
    }
    for (const bad of [0, 11, 2.5, -1, Number.NaN, "2", null, undefined]) {
      expect(isTopPage(bad)).toBe(false);
    }
  });
});

describe("parseTopPage", () => {
  // covers: spec 0025, a missing or odd ?page= shows page 1
  it("reads ?page=1 to ?page=10 and falls back to 1 for anything else", () => {
    expect(parseTopPage("3")).toBe(3);
    expect(parseTopPage("10")).toBe(10);
    for (const bad of [
      null,
      undefined,
      "",
      "0",
      "11",
      "abc",
      "2.5",
      "-3",
      "03",
      " 3",
    ]) {
      expect(parseTopPage(bad)).toBe(1);
    }
  });
});

describe("page ranks", () => {
  // covers: spec 0025, a page is a rank range
  it("gives each page its hundred ranks", () => {
    expect(topPageRanks(1)).toEqual({ first: 1, last: 100 });
    expect(topPageRanks(3)).toEqual({ first: 201, last: 300 });
    expect(topPageRange(10)).toBe("901–1000");
  });
});

describe("topPageSearch", () => {
  it("sets ?page=, drops it for page 1, and keeps other params", () => {
    expect(topPageSearch("", 3)).toBe("?page=3");
    expect(topPageSearch("?page=3", 1)).toBe("");
    expect(topPageSearch("?ref=chat&page=2", 4)).toBe("?ref=chat&page=4");
    expect(topPageSearch("?ref=chat&page=2", 1)).toBe("?ref=chat");
  });
});

describe("buildTopPage", () => {
  // covers: AC-3
  it("keeps BGG's own rank, so a missing rank leaves a gap", () => {
    const page = buildTopPage(1, [row(1, 36), row(2, 38)], "en");
    expect(page.page).toBe(1);
    expect(page.games.map((game) => game.rank)).toEqual([36, 38]);
  });

  // covers: AC-4
  it("shows the Chinese name first with the English name under it on /zh", () => {
    const raw = [row(1, 1, { name: "Azul", name_zh: "花砖物语" })];
    expect(buildTopPage(1, raw, "zh").games[0]).toMatchObject({
      name: "花砖物语",
      subName: "Azul",
    });
    expect(buildTopPage(1, raw, "en").games[0]).toMatchObject({
      name: "Azul",
      subName: null,
    });
  });

  it("shows the English name alone on /zh when there is no Chinese name", () => {
    const raw = [row(1, 1, { name: "Azul" })];
    expect(buildTopPage(1, raw, "zh").games[0]).toMatchObject({
      name: "Azul",
      subName: null,
    });
  });

  // covers: AC-4
  it("counts owners, treating a missing count as none", () => {
    const raw = [
      row(1, 1, { owner_count: 3 }),
      row(2, 2, { owner_count: null }),
    ];
    expect(buildTopPage(1, raw, "en").games.map((g) => g.ownerCount)).toEqual([
      3, 0,
    ]);
  });

  it("drops a row that has no id, name or rank", () => {
    const raw = [row(1, 1, { name: null })];
    expect(buildTopPage(2, raw, "en")).toEqual({ page: 2, games: [] });
  });
});
