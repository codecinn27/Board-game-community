import { describe, expect, it } from "vitest";
import {
  buildDetails,
  parseDetailsQuery,
  type DetailsRow,
} from "./details-export";

// Spec 0023, AC-17.

const q = (query: string) => parseDetailsQuery(new URLSearchParams(query));

function row(over: Partial<DetailsRow> = {}): DetailsRow {
  return {
    id: 1,
    name: "Alpha",
    name_zh: "阿尔法",
    description: "Text",
    description_zh: "中文",
    players_min: 2,
    players_max: 4,
    play_time_min: 20,
    play_time_max: 40,
    cover_path: "alpha.webp",
    reviewed_at: null,
    source_provider: null,
    source_id: null,
    bgg_id: null,
    bgg_rank: null,
    game_feels: [{ feels: { slug: "strategy", position: 3 } }],
    game_themes: [],
    game_mechanics: [
      { mechanics: { slug: "bluffing", position: 7 } },
      { mechanics: { slug: "trading", position: 1 } },
    ],
    ...over,
  };
}

describe("parseDetailsQuery", () => {
  it("allows no query", () => {
    expect(q("")).toEqual({ ok: true, ids: null, missing: false });
  });

  it("reads ids with spaces and removes repeats", () => {
    expect(q("ids=12, 15,12&missing=true")).toEqual({
      ok: true,
      ids: [12, 15],
      missing: true,
    });
  });

  it("refuses a bad list, too many ids, or a bad missing", () => {
    for (const query of [
      "ids=1,x",
      "ids=",
      "ids=0",
      `ids=${Array.from({ length: 201 }, (_, i) => i + 1).join(",")}`,
      "missing=yes",
    ]) {
      expect(q(query)).toMatchObject({ ok: false });
    }
  });
});

describe("buildDetails", () => {
  it("shapes a row with tags in position order", () => {
    const [game] = buildDetails([row()], false);
    expect(game).toMatchObject({
      game_id: 1,
      feels: ["strategy"],
      themes: [],
      mechanics: ["trading", "bluffing"],
      has_cover: true,
      reviewed: false,
      bgg_id: null,
    });
  });

  it("reads a one item array embed and a BGG id", () => {
    const [game] = buildDetails(
      [
        row({
          reviewed_at: "2026-12-01T00:00:00Z",
          source_provider: "bgg",
          source_id: "224517",
          game_feels: [{ feels: [{ slug: "party-games", position: 1 }] }],
        }),
      ],
      false,
    );
    expect(game).toMatchObject({
      feels: ["party-games"],
      reviewed: true,
      bgg_id: 224517,
    });
  });

  it("gives null for a non numeric or non BGG source", () => {
    const rows = [
      row({ id: 1, source_provider: "bgg", source_id: "abc" }),
      row({ id: 2, source_provider: "other", source_id: "12" }),
    ];
    expect(buildDetails(rows, false).map((g) => g.bgg_id)).toEqual([
      null,
      null,
    ]);
  });

  it("prefers the bgg columns over the old source link", () => {
    const [game] = buildDetails(
      [
        row({
          bgg_id: 7,
          bgg_rank: 12,
          source_provider: "bgg",
          source_id: "224517",
        }),
      ],
      false,
    );
    expect(game).toMatchObject({ bgg_id: 7, bgg_rank: 12 });
  });

  it("orders by id", () => {
    const games = buildDetails([row({ id: 5 }), row({ id: 2 })], false);
    expect(games.map((g) => g.game_id)).toEqual([2, 5]);
  });

  it("keeps only games with a gap when missing is on", () => {
    const rows = [
      row({ id: 1 }),
      row({ id: 2, description_zh: null }),
      row({ id: 3, cover_path: null }),
      row({ id: 4, game_mechanics: [] }),
      row({ id: 5, game_feels: [] }),
      row({ id: 6, play_time_max: null }),
      row({ id: 7, game_themes: [] }),
    ];
    expect(buildDetails(rows, true).map((g) => g.game_id)).toEqual([
      2, 3, 4, 5, 6,
    ]);
  });
});
