import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, setLocale, textOf } from "@/components/home/test-intl";
import { type ShelfData } from "@/lib/games/shelf";
import { EMPTY_PICKS, type Picks } from "@/lib/games/shelf-filter";
import { ShelfContent } from "./shelf-content";
import { ShelfSkeleton } from "./shelf-skeleton";

vi.mock(
  "@/i18n/navigation",
  async () => (await import("@/components/home/test-intl")).navigationMock,
);

// Spec 0007, AC-1, AC-7, AC-8, AC-17; spec 0021.

const card = (id: number, name: string, ownerCount: number) => ({
  id,
  name,
  coverTint: null,
  coverPath: null,
  ownerCount,
  avgRecommendation: null,
  bggRank: null,
  playersMin: 2,
  playersMax: 4,
  playTimeMin: 30,
  playTimeMax: 45,
});

const record = (id: number, name: string, ownerIds: string[]) => ({
  id,
  names: [name],
  ownerIds,
  playersMin: 2,
  playersMax: 4,
  playTimeMin: 30,
  playTimeMax: 45,
  feels: id === 2 ? ["party"] : [],
  themes: [],
  mechanics: [],
});

const data: ShelfData = {
  games: [card(1, "Azul", 2), card(2, "Dixit", 1)],
  owners: [
    { memberId: "m1", name: "Mei", gameCount: 2 },
    { memberId: "m2", name: "Sara", gameCount: 1 },
  ],
  search: [record(1, "azul", ["m1", "m2"]), record(2, "dixit", ["m1"])],
  choices: {
    feels: [{ slug: "party", label: "Party" }],
    themes: [],
    mechanics: [],
  },
};
const empty: ShelfData = {
  games: [],
  owners: [],
  search: [],
  choices: { feels: [], themes: [], mechanics: [] },
};

const withPicks = (over: Partial<Picks>) =>
  render(<ShelfContent data={data} picks={{ ...EMPTY_PICKS, ...over }} />);

/** The `<li>` tags of the games list, in order: true when hidden. */
const hidden = (html: string) =>
  [...html.matchAll(/<li( hidden="")?>/g)].map((m) => m[1] !== undefined);

describe("ShelfContent", () => {
  beforeEach(() => setLocale("en"));

  // covers: spec 0021 AC-1, AC-12, AC-19, AC-22
  it("shows one list with the search box, the Filters button, and the default count", () => {
    const html = render(<ShelfContent data={data} />);

    expect(html).toContain('aria-label="Search by name"');
    expect(textOf(html)).toContain("Filters");
    expect(textOf(html)).not.toContain("Filters ·");
    expect(html).toMatch(/<p[^>]*role="status"[^>]*>2 of 2 games<\/p>/);
    expect(html).toContain('aria-label="Remove All owners"');
    expect(hidden(html)).toEqual([false, false]);
    expect(html).not.toContain("<nav");
    expect(textOf(html)).not.toContain("Clear all");
  });

  // covers: spec 0021 AC-12, AC-20, AC-22
  it("reads the plain count for every game, with Clear all back to the default", () => {
    const html = withPicks({ allGames: true });

    expect(html).toMatch(/<p[^>]*role="status"[^>]*>2 games<\/p>/);
    expect(html).not.toContain("Remove All owners");
    expect(textOf(html)).toContain("Clear all");
  });

  // covers: spec 0007 AC-17
  it("shows the layout picker, on the layout given", () => {
    const html = render(<ShelfContent data={data} layout="list" />);

    expect(html).toContain('aria-label="Shelf layout"');
    expect(html).toContain('data-layout="list"');
  });

  // covers: spec 0021 AC-14, AC-12
  it("hides the games that do not match in the first HTML", () => {
    const html = withPicks({ q: "dix" });

    expect(hidden(html)).toEqual([true, false]);
    expect(textOf(html)).toContain("1 of 2 games");
    expect(html).toContain('value="dix"');
  });

  // covers: spec 0021 AC-11
  it("shows each pick as a chip, in panel order, and counts them", () => {
    const html = withPicks({
      owners: ["m1"],
      players: [3, 5],
      time: [30, 90],
      feels: ["party"],
    });
    const labels = [...html.matchAll(/aria-label="Remove ([^"]+)"/g)].map(
      (m) => m[1],
    );

    expect(labels).toEqual(["Mei", "3 to 5 players", "30 to 90 min", "Party"]);
    expect(textOf(html)).toContain("Filters · 4");
    expect(textOf(html)).toContain("Clear all");
  });

  // covers: spec 0021 AC-13
  it("shows the no match block and keeps every card mounted", () => {
    const html = withPicks({ q: "zzz" });

    expect(textOf(html)).toContain("No games match");
    expect(textOf(html)).toContain("0 of 2 games");
    expect(textOf(html)).toContain("Clear all");
    expect(hidden(html)).toEqual([true, true]);
  });

  // covers: spec 0021 AC-18
  it("writes the controls and the counts in Chinese", () => {
    setLocale("zh");

    expect(textOf(render(<ShelfContent data={data} />))).toContain("2 款游戏");
    const html = withPicks({ q: "dix" });
    expect(textOf(html)).toContain("2 款游戏中的 1 款");
    expect(html).toContain('aria-label="搜索游戏名称"');
  });

  describe("with games nobody owns", () => {
    const mixed: ShelfData = {
      ...data,
      games: [card(1, "Azul", 2), card(3, "Catan", 0), card(2, "Dixit", 1)],
      search: [
        record(1, "azul", ["m1", "m2"]),
        record(3, "catan", []),
        record(2, "dixit", ["m1"]),
      ],
    };
    const show = (over: Partial<Picks> = {}) =>
      render(<ShelfContent data={mixed} picks={{ ...EMPTY_PICKS, ...over }} />);

    // covers: spec 0021 AC-19, AC-22
    it("hides unowned games in the first HTML while the default is on", () => {
      const html = show();

      expect(hidden(html)).toEqual([false, true, false]);
      expect(textOf(html)).toContain("2 of 3 games");
    });

    // covers: spec 0021 AC-20
    it("shows every game with games=all", () => {
      expect(hidden(show({ allGames: true }))).toEqual([false, false, false]);
    });

    // covers: spec 0021 AC-23, AC-13
    it("offers Search all games when only an unowned game matches", () => {
      const html = show({ q: "catan" });

      expect(hidden(html)).toEqual([true, true, true]);
      expect(textOf(html)).toContain("No owned games match");
      expect(textOf(html)).toContain("Only games that nobody owns match");
      expect(textOf(html)).toContain("Search all games");
      expect(textOf(html)).toContain("Clear all");
    });

    // covers: spec 0021 AC-23
    it("shows only Clear all when no game at all matches", () => {
      const text = textOf(show({ q: "zzz" }));

      expect(text).toContain("No games match");
      expect(text).not.toContain("Search all games");
      expect(text).toContain("Clear all");
    });

    // covers: spec 0021 AC-23
    it("finds the unowned game once every game is in scope", () => {
      const html = show({ q: "catan", allGames: true });

      expect(hidden(html)).toEqual([true, false, true]);
      expect(textOf(html)).toContain("1 of 3 games");
    });

    // covers: spec 0021 AC-25
    it("writes the new text in Chinese", () => {
      setLocale("zh");
      const html = show({ q: "catan" });

      expect(html).toContain('aria-label="移除 所有主人"');
      expect(textOf(html)).toContain("搜索全部游戏");
      expect(textOf(html)).toContain("没有符合的已拥有游戏");
    });
  });

  // covers: AC-7
  it("shows only the empty block, with no search or button", () => {
    const html = render(<ShelfContent data={empty} />);

    expect(textOf(html)).toContain("The shelf is empty");
    expect(textOf(html)).toContain("Members can add the games they own");
    expect(html).not.toContain("<input");
    expect(html).not.toContain("<button");
    expect(html).not.toContain("<a ");
    expect(textOf(html)).not.toMatch(/\d+ games?/);
  });

  // covers: AC-7
  it("writes the empty block in Chinese", () => {
    setLocale("zh");

    expect(textOf(render(<ShelfContent data={empty} />))).toContain(
      "游戏架还是空的",
    );
  });
});

describe("ShelfSkeleton", () => {
  // covers: AC-8
  it("shows six placeholder cards, marked busy with the label", () => {
    const html = render(<ShelfSkeleton label="Loading games" />);

    expect(html).toMatch(
      /<ul[^>]*aria-busy="true"[^>]*aria-label="Loading games"/,
    );
    expect(html.match(/<li/g)).toHaveLength(6);
    expect(html).not.toContain("<a ");
  });

  // covers: AC-22
  it("keeps the Grid shape and has no live picker buttons", () => {
    const html = render(<ShelfSkeleton label="Loading games" />);

    expect(html).toContain("grid-cols-2 gap-x-3 gap-y-6");
    expect(html).not.toContain("<button");
  });
});
