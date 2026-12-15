import { beforeEach, describe, expect, it, vi } from "vitest";
import { type ShelfCard as ShelfCardData } from "@/lib/games/shelf";
import { render, setLocale, textOf } from "@/components/home/test-intl";
import { ShelfCard } from "./shelf-card";
import { ShelfGrid } from "./shelf-grid";

vi.mock(
  "@/i18n/navigation",
  async () => (await import("@/components/home/test-intl")).navigationMock,
);

// Spec 0007, AC-1, AC-2, AC-16.

function card(over: Partial<ShelfCardData> = {}): ShelfCardData {
  return {
    id: 5,
    name: "SETI",
    coverTint: null,
    coverPath: null,
    ownerCount: 2,
    avgRecommendation: 8.5,
    bggRank: null,
    playersMin: 3,
    playersMax: 10,
    playTimeMin: 30,
    playTimeMax: 45,
    ...over,
  };
}

describe("ShelfCard", () => {
  beforeEach(() => setLocale("en"));

  // covers: AC-1
  it("is one whole link to the game in the current language", () => {
    const html = render(<ShelfCard game={card()} />);

    const link = /<a[^>]*href="\/en\/games\/5"[^>]*>([\s\S]*?)<\/a>/.exec(html);
    expect(link).not.toBeNull();
    expect(textOf(link?.[1] ?? "")).toContain("SETI");
    expect(html.match(/<a /g)).toHaveLength(1);
  });

  // covers: AC-1
  it("links in Chinese too", () => {
    setLocale("zh");

    const html = render(<ShelfCard game={card()} />);

    expect(html).toContain('href="/zh/games/5"');
  });

  // covers: AC-2
  it("hides the cover tile from screen readers and clamps the name", () => {
    const html = render(<ShelfCard game={card()} />);

    expect(html).toMatch(/<div[^>]*aria-hidden="true"[^>]*>/);
    expect(html).toMatch(/line-clamp-2[^>]*>SETI</);
  });

  // covers: AC-2, AC-16
  it("shows players, duration, then owners, with a spoken form for ranges", () => {
    const html = render(<ShelfCard game={card()} />);
    const text = textOf(html);

    expect(html).toMatch(/aria-hidden="true"[^>]*>3–10 players</);
    expect(html).toMatch(/aria-hidden="true"[^>]*>30–45 min</);
    expect(text).toContain("3 to 10 players");
    expect(text).toContain("30 to 45 minutes");
    expect(text.indexOf("3–10 players")).toBeLessThan(
      text.indexOf("30–45 min"),
    );
    expect(text.indexOf("30–45 min")).toBeLessThan(text.indexOf("2 owners"));
  });

  // covers: AC-2
  it("pluralizes the owner count", () => {
    expect(
      textOf(render(<ShelfCard game={card({ ownerCount: 1 })} />)),
    ).toContain("1 owner");
    expect(
      textOf(render(<ShelfCard game={card({ ownerCount: 1 })} />)),
    ).not.toContain("1 owners");
    setLocale("zh");
    expect(
      textOf(render(<ShelfCard game={card({ ownerCount: 3 })} />)),
    ).toContain("3 位主人");
  });

  // covers: AC-2
  it("shows no rating and no star, even for a rated game", () => {
    const html = render(<ShelfCard game={card()} />);

    expect(textOf(html)).not.toContain("8.5");
    expect(html).not.toContain("lucide-star");
  });

  // covers: AC-16
  it("shows one number when both ends are equal", () => {
    const html = render(
      <ShelfCard
        game={card({
          playersMin: 1,
          playersMax: 1,
          playTimeMin: 30,
          playTimeMax: 30,
        })}
      />,
    );

    expect(textOf(html)).toContain("1 player");
    expect(textOf(html)).not.toContain("1 players");
    expect(html).toMatch(/aria-hidden="true"[^>]*>30 min</);
    expect(textOf(html)).toContain("30 minutes");
  });

  // covers: AC-16
  it("leaves out a fact when either end is unknown", () => {
    const html = render(
      <ShelfCard
        game={card({ playersMax: null, playTimeMin: null, playTimeMax: null })}
      />,
    );

    expect(html).not.toContain("lucide-dices size-3.5"); // the tile has its own
    expect(html).not.toContain("lucide-clock");
    expect(textOf(html)).not.toContain("?");
    expect(textOf(html)).toContain("2 owners");
  });

  // covers: AC-2, AC-16
  it("says players and duration in Chinese", () => {
    setLocale("zh");

    const text = textOf(render(<ShelfCard game={card()} />));

    expect(text).toContain("3–10 人");
    expect(text).toContain("30 到 45 分钟");
  });
});

describe("ShelfGrid", () => {
  beforeEach(() => setLocale("en"));

  // covers: AC-1, AC-4
  it("renders one card per game in the order given, in the responsive grid", () => {
    const html = render(
      <ShelfGrid
        games={[
          card({ id: 1, name: "Azul" }),
          card({ id: 2, name: "Dixit" }),
          card({ id: 3, name: "Wingspan" }),
        ]}
        layout="grid"
      />,
    );

    expect(html.match(/<li/g)).toHaveLength(3);
    expect(html.indexOf("Azul")).toBeLessThan(html.indexOf("Dixit"));
    expect(html.indexOf("Dixit")).toBeLessThan(html.indexOf("Wingspan"));
    expect(html).toContain(
      "grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-6 md:gap-x-4 xl:grid-cols-10",
    );
  });

  // covers: AC-17
  it("shows the sort note and four layout buttons in picker order", () => {
    const html = render(<ShelfGrid games={[card()]} layout="grid" />);

    expect(textOf(html)).toContain("A to Z");
    expect(html).toMatch(/role="group"[^>]*aria-label="Shelf layout"/);
    const names = [...html.matchAll(/<button[^>]*aria-label="([^"]+)"/g)].map(
      (m) => m[1],
    );
    expect(names).toEqual(["Grid", "Compact", "List", "Covers only"]);
  });

  // covers: AC-17, AC-19
  it.each(["grid", "compact", "list", "covers"] as const)(
    "starts on the saved %s layout, pressed and on the list",
    (layout) => {
      const html = render(<ShelfGrid games={[card()]} layout={layout} />);

      expect(html).toMatch(new RegExp(`<ul data-layout="${layout}"`));
      expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
      expect(html).toMatch(/aria-pressed="true"[^>]*>/);
      const pressed =
        /<button[^>]*aria-label="([^"]+)"[^>]*aria-pressed="true"/.exec(html);
      const label = {
        grid: "Grid",
        compact: "Compact",
        list: "List",
        covers: "Covers only",
      }[layout];
      expect(pressed?.[1]).toBe(label);
    },
  );

  // covers: AC-20
  it("uses each layout's own columns", () => {
    expect(render(<ShelfGrid games={[card()]} layout="list" />)).toContain(
      "grid-cols-1 md:grid-cols-2 md:gap-x-8 xl:grid-cols-3",
    );
    expect(render(<ShelfGrid games={[card()]} layout="covers" />)).toContain(
      "grid-cols-4 gap-1.5 sm:grid-cols-6 md:grid-cols-8 md:gap-2 xl:grid-cols-12",
    );
  });

  // covers: AC-17
  it("writes the picker in Chinese", () => {
    setLocale("zh");

    const html = render(<ShelfGrid games={[card()]} layout="grid" />);

    expect(html).toMatch(/aria-label="排列方式"/);
    expect(html).toContain('aria-label="仅封面"');
  });

  // covers: AC-18, AC-20
  it("keeps the name in the link in Covers, hidden only visually", () => {
    const html = render(<ShelfGrid games={[card()]} layout="covers" />);

    expect(html).toMatch(
      /<a [^>]*href="\/en\/games\/5"[\s\S]*group-data-\[layout=covers\]:sr-only[^>]*>SETI</,
    );
  });

  // covers: spec 0007 AC-23, AC-24
  it("shows a rank badge and a BGG fact for a ranked game", () => {
    const html = render(<ShelfCard game={card({ bggRank: 1234 })} />);

    expect(html).toMatch(/aria-hidden="true"[^>]*>#1,234</);
    expect(html).toMatch(/aria-hidden="true"[^>]*>BGG #1,234</);
    expect(textOf(html)).toContain("BoardGameGeek rank 1,234");
    expect(textOf(html).indexOf("30 to 45 minutes")).toBeLessThan(
      textOf(html).indexOf("BoardGameGeek rank"),
    );
  });

  // covers: spec 0007 AC-23, AC-24
  it("shows no badge and no BGG line without a rank", () => {
    const html = render(<ShelfCard game={card({ bggRank: null })} />);

    expect(html).not.toContain("#");
    expect(textOf(html)).not.toContain("BGG");
  });
});
