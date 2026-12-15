import { describe, expect, it } from "vitest";
import { fixtureGames, fixtureOwners, fixtureProfiles } from "./fixtures";
import { buildShelfData, compareNames } from "./shelf";
import { type SearchChoice, type ShelfGame } from "./types";

// Spec 0007, AC-2, AC-3, AC-11.

function fixture(id: number, name: string): ShelfGame {
  return {
    id,
    name,
    created_at: "2026-01-01T00:00:00Z",
    added_by: null,
    cover_path: null,
    cover_tint: null,
    rating_count: 0,
    avg_recommendation: null,
    bgg_rank: null,
    players_min: null,
    players_max: null,
    play_time_min: null,
    play_time_max: null,
  };
}

describe("compareNames", () => {
  // covers: AC-3
  it("ignores case", () => {
    expect(compareNames("azul", "Azul")).toBe(0);
    expect(compareNames("SETI", "Splendor")).toBeLessThan(0);
  });

  // covers: AC-3
  it("compares by code point, so Chinese sorts after Latin", () => {
    expect(compareNames("三国杀", "Wingspan")).toBeGreaterThan(0);
    expect(compareNames("Wingspan", "三国杀")).toBeLessThan(0);
  });

  // covers: AC-3
  it("compares whole code points, not UTF-16 units", () => {
    // U+1F600 is a surrogate pair (0xD83D first) but a higher code point than U+FF5E.
    expect(compareNames("\u{1F600}", "\uFF5E")).toBeGreaterThan(0);
  });

  // covers: AC-3
  it("puts the shorter name first when one is a prefix", () => {
    expect(compareNames("Dix", "Dixit")).toBeLessThan(0);
  });
});

describe("buildShelfData over the fixture data", () => {
  const { games } = buildShelfData(
    fixtureGames,
    fixtureProfiles,
    fixtureOwners,
  );

  // covers: AC-3, AC-11
  it("lists all 12 games A to Z", () => {
    expect(games.map((g) => g.name)).toEqual([
      "Ark Nova",
      "Azul",
      "Cascadia",
      "Codenames",
      "Dixit",
      "Just One",
      "Magical Athlete",
      "SETI",
      "Splendor",
      "Ticket to Ride",
      "Wingspan",
      "三国杀",
    ]);
  });

  // covers: AC-2
  it("derives the owner count from the owner links", () => {
    const byName = new Map(games.map((g) => [g.name, g]));
    expect(byName.get("Wingspan")?.ownerCount).toBe(4);
    expect(byName.get("SETI")?.ownerCount).toBe(1);
    const total = games.reduce((sum, g) => sum + g.ownerCount, 0);
    expect(total).toBe(fixtureOwners.length);
  });

  // covers: AC-2
  it("keeps a missing average as null", () => {
    expect(
      games.find((g) => g.name === "Just One")?.avgRecommendation,
    ).toBeNull();
    expect(games.find((g) => g.name === "SETI")?.avgRecommendation).toBe(8.6);
  });
});

describe("buildShelfData ties", () => {
  // covers: AC-3
  it("breaks equal names by id ascending", () => {
    const { games } = buildShelfData(
      [fixture(9, "Twin"), fixture(2, "twin"), fixture(5, "Twin")],
      [],
      [],
    );
    expect(games.map((g) => g.id)).toEqual([2, 5, 9]);
  });

  // covers: AC-7
  it("returns no cards for no games", () => {
    expect(buildShelfData([], [], []).games).toEqual([]);
  });

  // covers: AC-11
  it("gives a game with no owner links a count of 0", () => {
    const { games } = buildShelfData([fixture(1, "Solo")], [], []);
    expect(games[0]?.ownerCount).toBe(0);
  });
});

describe("buildShelfData owners", () => {
  const { owners } = buildShelfData(
    fixtureGames,
    fixtureProfiles,
    fixtureOwners,
  );

  // covers: spec 0021 AC-4
  it("lists members A to Z with their game counts", () => {
    expect(owners.map((o) => [o.name, o.gameCount])).toEqual([
      ["Arif", 5],
      ["Jun", 5],
      ["Mei", 5],
      ["Sara", 6],
    ]);
  });

  // covers: spec 0021 AC-4
  it("leaves out a member who owns nothing and counts a repeated link once", () => {
    const profiles = [
      { id: "b", display_name: "Bo" },
      { id: "a", display_name: "Al" },
      { id: "z", display_name: "Zed" },
    ];
    const link = (game_id: number, member_id: string) => ({
      game_id,
      member_id,
      created_at: "2026-01-01T00:00:00Z",
    });
    const built = buildShelfData(
      [fixture(1, "One"), fixture(2, "Two")],
      profiles,
      [link(2, "b"), link(1, "b"), link(1, "b"), link(1, "a")],
    );

    expect(built.owners.map((o) => [o.name, o.gameCount])).toEqual([
      ["Al", 1],
      ["Bo", 2],
    ]);
    expect(built.games[0]?.ownerCount).toBe(2);
  });
});

describe("buildShelfData search records and choices", () => {
  const choice = (
    id: number,
    slug: string,
    position: number,
  ): SearchChoice => ({
    id,
    slug,
    name_en: slug.toUpperCase(),
    name_zh: `中${slug}`,
    position,
  });
  const rows = [
    {
      id: 1,
      name: "Wingspan",
      name_zh: "展翅翱翔",
      feels: [choice(2, "calm", 2)],
      themes: [],
      mechanics: [],
    },
    {
      id: 2,
      name: "Azul",
      name_zh: null,
      feels: [choice(1, "party", 1), choice(2, "calm", 2)],
      themes: [],
      mechanics: [],
    },
  ];
  const games = [fixture(1, "展翅翱翔"), fixture(2, "Azul")];

  // covers: spec 0021 AC-2
  it("holds both names, in the order of the cards", () => {
    const built = buildShelfData(games, [], [], rows, "zh");
    expect(built.search.map((r) => r.id)).toEqual(built.games.map((g) => g.id));
    expect(built.search.find((r) => r.id === 1)?.names).toEqual([
      "wingspan",
      "展翅翱翔",
    ]);
    expect(built.search.find((r) => r.id === 2)?.names).toEqual(["azul"]);
  });

  // covers: spec 0021 AC-8
  it("lists each used choice once, in position order, in the page language", () => {
    expect(buildShelfData(games, [], [], rows, "en").choices.feels).toEqual([
      { slug: "party", label: "PARTY" },
      { slug: "calm", label: "CALM" },
    ]);
    expect(
      buildShelfData(games, [], [], rows, "zh").choices.feels[0]?.label,
    ).toBe("中party");
    expect(buildShelfData(games, [], [], rows).choices.themes).toEqual([]);
  });

  // covers: spec 0007 AC-23
  it("passes on a rank from 1 to 1000 and hides the rest", () => {
    const games = [
      { ...fixture(1, "A"), bgg_rank: 1 },
      { ...fixture(2, "B"), bgg_rank: 1000 },
      { ...fixture(3, "C"), bgg_rank: 1001 },
      fixture(4, "D"),
    ];
    const ranks = buildShelfData(games, [], []).games.map((g) => g.bggRank);
    expect(ranks).toEqual([1, 1000, null, null]);
  });
});
