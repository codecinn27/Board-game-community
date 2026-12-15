import { describe, expect, it } from "vitest";
import { buildTopBlock, toRawBlock, type TopRow } from "./top-1000";
import { isTopOffset, TOP_OFFSETS } from "./top-1000-shared";

// Spec 0024, AC-3, AC-4, AC-7.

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

const many = (count: number) =>
  Array.from({ length: count }, (_, i) => row(i + 1, i + 1));

describe("isTopOffset", () => {
  // covers: AC-7
  it("accepts 0, 50, up to 950 only", () => {
    expect(TOP_OFFSETS).toEqual(Array.from({ length: 20 }, (_, i) => i * 50));
    for (const good of TOP_OFFSETS) expect(isTopOffset(good)).toBe(true);
    for (const bad of [
      25,
      50.5,
      Number.NaN,
      "50",
      1000,
      -50,
      null,
      undefined,
    ]) {
      expect(isTopOffset(bad)).toBe(false);
    }
  });
});

describe("toRawBlock", () => {
  // covers: AC-3
  it("keeps 50 rows and reports more when a 51st exists", () => {
    const block = toRawBlock(many(51), 0);
    expect(block.rows).toHaveLength(50);
    expect(block.hasMore).toBe(true);
  });

  it("reports no more on a short block", () => {
    const block = toRawBlock(many(20), 100);
    expect(block.rows).toHaveLength(20);
    expect(block.hasMore).toBe(false);
  });

  // covers: AC-3 (ties never push past 1000 rows)
  it("never offers a 21st block, even with a 51st row", () => {
    const block = toRawBlock(many(51), 950);
    expect(block.rows).toHaveLength(50);
    expect(block.hasMore).toBe(false);
  });
});

describe("buildTopBlock", () => {
  // covers: AC-3
  it("keeps BGG's own rank, so a missing rank leaves a gap", () => {
    const block = buildTopBlock(
      { rows: [row(1, 36), row(2, 38)], hasMore: false },
      "en",
    );
    expect(block.games.map((game) => game.rank)).toEqual([36, 38]);
  });

  // covers: AC-4
  it("shows the Chinese name first with the English name under it on /zh", () => {
    const raw = {
      rows: [row(1, 1, { name: "Azul", name_zh: "花砖物语" })],
      hasMore: false,
    };
    expect(buildTopBlock(raw, "zh").games[0]).toMatchObject({
      name: "花砖物语",
      subName: "Azul",
    });
    expect(buildTopBlock(raw, "en").games[0]).toMatchObject({
      name: "Azul",
      subName: null,
    });
  });

  it("shows the English name alone on /zh when there is no Chinese name", () => {
    const raw = { rows: [row(1, 1, { name: "Azul" })], hasMore: false };
    expect(buildTopBlock(raw, "zh").games[0]).toMatchObject({
      name: "Azul",
      subName: null,
    });
  });

  // covers: AC-4
  it("counts owners, treating a missing count as none", () => {
    const raw = {
      rows: [row(1, 1, { owner_count: 3 }), row(2, 2, { owner_count: null })],
      hasMore: false,
    };
    expect(buildTopBlock(raw, "en").games.map((g) => g.ownerCount)).toEqual([
      3, 0,
    ]);
  });

  it("drops a row that has no id, name or rank", () => {
    const raw = { rows: [row(1, 1, { name: null })], hasMore: true };
    expect(buildTopBlock(raw, "en")).toEqual({ games: [], hasMore: true });
  });
});
