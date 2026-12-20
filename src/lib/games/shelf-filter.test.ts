import { describe, expect, it } from "vitest";
import {
  EMPTY_PICKS,
  isDefault,
  isFiltering,
  isOwnedOnly,
  matchingIds,
  maxPlayers,
  normalizeSearch,
  ownedCount,
  parsePicks,
  playerRange,
  pickCount,
  toggleValue,
  timeRange,
  toSearchParams,
  withOwners,
  writeQuery,
  type KnownValues,
  type Picks,
  type SearchRecord,
} from "./shelf-filter";

// Spec 0021.

function record(id: number, over: Partial<SearchRecord> = {}): SearchRecord {
  return {
    id,
    names: [],
    ownerIds: [],
    playersMin: 2,
    playersMax: 4,
    playTimeMin: 20,
    playTimeMax: 20,
    feels: [],
    themes: [],
    mechanics: [],
    ...over,
  };
}

/** Every game in scope, so the rule under test is the only one at work. */
function found(records: SearchRecord[], over: Partial<Picks>): number[] {
  return [...matchingIds(records, { ...EMPTY_PICKS, allGames: true, ...over })];
}

const known: KnownValues = {
  owners: ["a", "b", "c"],
  feels: ["party", "strategy"],
  themes: ["fantasy"],
  mechanics: ["drafting", "bluffing"],
};

const parse = (query: string) => parsePicks(new URLSearchParams(query), known);

describe("normalizeSearch", () => {
  // covers: AC-2
  it("drops case, spaces, punctuation, symbols, and full width forms", () => {
    expect(normalizeSearch("  Ticket-to Ride! ")).toBe("tickettoride");
    expect(normalizeSearch("ＡＺＵＬ　２")).toBe("azul2");
    expect(normalizeSearch("工业革命：伯明翰")).toBe("工业革命伯明翰");
    expect(normalizeSearch("!!! +")).toBe("");
  });
});

describe("name search", () => {
  const records = [
    record(1, { names: ["wingspan", "展翅翱翔"] }),
    record(2, { names: ["azul"] }),
  ];

  // covers: AC-2
  it("matches part of either name", () => {
    expect(found(records, { q: "Wing" })).toEqual([1]);
    expect(found(records, { q: "翱翔" })).toEqual([1]);
    expect(found(records, { q: "ａｚ ｕｌ" })).toEqual([2]);
  });

  // covers: AC-2
  it("forgives no typo and never joins the two names", () => {
    expect(found(records, { q: "wingpsan" })).toEqual([]);
    expect(found(records, { q: "span展" })).toEqual([]);
  });

  it("is no search when only symbols are typed", () => {
    expect(found(records, { q: "?!" })).toEqual([1, 2]);
  });
});

describe("players", () => {
  const records = [
    record(1, { playersMin: 2, playersMax: 4 }),
    record(2, { playersMin: 5, playersMax: 8 }),
    record(3, { playersMin: null, playersMax: 8 }),
    record(4, { playersMin: 1, playersMax: null }),
  ];

  // covers: AC-5, AC-7
  it("matches any overlap and hides a half known range", () => {
    expect(found(records, { players: [2, 2] })).toEqual([1]);
    expect(found(records, { players: [4, 5] })).toEqual([1, 2]);
    expect(found(records, { players: [3, 10] })).toEqual([1, 2]);
    expect(found(records, { players: [9, 40] })).toEqual([]);
    expect(found(records, {})).toEqual([1, 2, 3, 4]);
  });

  // covers: AC-5, AC-11
  it("holds the whole slider as no filter", () => {
    expect(playerRange(1, 8, 8)).toBeNull();
    expect(playerRange(2, 8, 8)).toEqual([2, 8]);
    expect(playerRange(1, 7, 8)).toEqual([1, 7]);
  });

  it("takes the slider end from the largest count, at least 1", () => {
    expect(maxPlayers(records)).toBe(8);
    expect(maxPlayers([record(1, { playersMax: null })])).toBe(1);
  });
});

describe("duration", () => {
  const game = record(1, { playTimeMin: 15, playTimeMax: 45 });

  // covers: AC-6
  it.each([
    [[0, 15], [1]],
    [[45, 90], [1]],
    [[30, 30], [1]],
    [[0, 0], []],
    [[60, 120], []],
  ] as const)("a 15 to 45 minute game against %j", (time, ids) => {
    expect(found([game], { time })).toEqual(ids);
  });

  // covers: AC-6
  it("has no upper limit at the right end of the slider", () => {
    const long = record(2, { playTimeMin: 360, playTimeMax: 480 });
    expect(found([game, long], { time: [60, 300] })).toEqual([2]);
    expect(found([game, long], { time: [60, 285] })).toEqual([]);
    expect(found([game, long], { time: [0, 285] })).toEqual([1]);
  });

  // covers: AC-6, AC-11
  it("holds the whole slider as no filter", () => {
    expect(timeRange(0, 300)).toBeNull();
    expect(timeRange(0, 90)).toEqual([0, 90]);
    expect(timeRange(30, 300)).toEqual([30, 300]);
  });

  // covers: AC-7
  it("hides a game with either end missing", () => {
    const records = [
      record(1, { playTimeMin: null }),
      record(2, { playTimeMax: null }),
    ];
    expect(found(records, { time: [0, 90] })).toEqual([]);
  });
});

describe("owners and categories together", () => {
  const records = [
    record(1, {
      names: ["one"],
      ownerIds: ["a"],
      feels: ["party"],
      mechanics: ["drafting"],
    }),
    record(2, {
      names: ["two"],
      ownerIds: ["b"],
      feels: ["party"],
      mechanics: ["bluffing"],
    }),
    record(3, {
      names: ["three"],
      ownerIds: ["c"],
      feels: ["party"],
      mechanics: ["drafting"],
    }),
    record(4, { names: ["four"], ownerIds: ["a"], mechanics: ["drafting"] }),
  ];
  const picks: Partial<Picks> = {
    owners: ["a", "b"],
    feels: ["party"],
    mechanics: ["drafting", "bluffing"],
  };

  // covers: AC-4, AC-8, AC-9
  it("matches any within a group and all across groups", () => {
    expect(found(records, picks)).toEqual([1, 2]);
    expect(found(records, { ...picks, q: "tw" })).toEqual([2]);
  });
});

describe("pickCount", () => {
  // covers: AC-11
  it("counts each pick once and the search text not at all", () => {
    const picks: Picks = {
      ...EMPTY_PICKS,
      q: "azul",
      owners: ["a", "b"],
      players: [3, 5],
      time: [0, 30],
      themes: ["fantasy"],
    };
    expect(pickCount(picks)).toBe(5);
    const all = { ...EMPTY_PICKS, allGames: true };
    expect(isFiltering({ ...all, q: "azul" })).toBe(true);
    expect(isFiltering({ ...all, q: "--" })).toBe(false);
  });
});

describe("toggleValue", () => {
  it("keeps the panel's order, not the order picked", () => {
    const order = ["x", "y", "z"];
    expect(toggleValue(["z"], "x", order)).toEqual(["x", "z"]);
    expect(toggleValue(["x", "z"], "x", order)).toEqual(["z"]);
  });
});

describe("parsePicks", () => {
  // covers: AC-14
  it("reads good values and orders them as the panel does", () => {
    expect(
      parse(
        "q=Az&owner=c,a&players=3-5&time=30-90&feel=strategy&theme=fantasy&mechanic=bluffing,drafting",
      ),
    ).toEqual({
      q: "Az",
      owners: ["a", "c"],
      allGames: false,
      players: [3, 5],
      time: [30, 90],
      feels: ["strategy"],
      themes: ["fantasy"],
      mechanics: ["drafting", "bluffing"],
    });
  });

  // covers: AC-14
  it("ignores junk", () => {
    expect(
      parse("owner=z,,&players=0-4&time=forever&feel=PARTY&view=owner"),
    ).toEqual(EMPTY_PICKS);
    for (const bad of ["4", "5-3", "-1", "2.5-4", "five", "", "1-9999"]) {
      expect(parse(`players=${bad}`).players, bad).toBeNull();
    }
  });

  // covers: AC-6, AC-14
  it("ignores a time range that is not on the slider", () => {
    for (const bad of [
      "90-30",
      "0-315",
      "10-90",
      "30",
      "30-",
      "-90",
      "short",
    ]) {
      expect(parse(`time=${bad}`).time, bad).toBeNull();
    }
    expect(parse("time=0-300").time).toBeNull();
  });

  // covers: AC-14
  it("ignores a repeated parameter", () => {
    expect(parse("players=2-3&players=3-4&q=a&q=b")).toEqual(EMPTY_PICKS);
    expect(
      parsePicks(toSearchParams({ owner: ["a", "b"] }), known).owners,
    ).toEqual([]);
  });

  it("keeps the first 100 code points of the search", () => {
    expect(Array.from(parse(`q=${"𠮷".repeat(120)}`).q)).toHaveLength(100);
  });
});

describe("writeQuery", () => {
  const picks: Picks = {
    q: "50% off & more",
    owners: ["a", "b"],
    allGames: false,
    players: [3, 3],
    time: [30, 300],
    feels: ["party"],
    themes: ["fantasy"],
    mechanics: ["drafting"],
  };

  // covers: AC-14
  it("writes in a fixed order, round trips, and keeps other parameters", () => {
    const query = writeQuery("utm_source=chat&players=9-9", picks);
    expect([...new URLSearchParams(query).keys()]).toEqual([
      "q",
      "owner",
      "players",
      "time",
      "feel",
      "theme",
      "mechanic",
      "utm_source",
    ]);
    expect(parse(query)).toEqual(picks);
  });

  it("writes nothing for no picks or a symbols only search", () => {
    expect(writeQuery("q=x&owner=a", { ...EMPTY_PICKS, q: "??" })).toBe("");
  });
});

describe("the All owners default", () => {
  const records = [
    record(1, { names: ["azul"], ownerIds: ["a"] }),
    record(2, { names: ["azul mini"] }),
    record(3, { names: ["dixit"], ownerIds: ["b"] }),
  ];
  const scope = (picks: Picks) => [...matchingIds(records, picks)];

  // covers: AC-19
  it("shows only games with an owner when nothing is picked", () => {
    expect(scope(EMPTY_PICKS)).toEqual([1, 3]);
    expect(isOwnedOnly(EMPTY_PICKS)).toBe(true);
    expect(ownedCount(records)).toBe(2);
  });

  // covers: AC-20
  it("shows every game with allGames, and named owners win over both", () => {
    expect(scope({ ...EMPTY_PICKS, allGames: true })).toEqual([1, 2, 3]);
    expect(scope({ ...EMPTY_PICKS, owners: ["b"] })).toEqual([3]);
    expect(scope({ ...EMPTY_PICKS, owners: ["b"], allGames: true })).toEqual([
      3,
    ]);
  });

  // covers: AC-20
  it("replaces the default with a named owner, and shows all once the last goes", () => {
    const one = withOwners(EMPTY_PICKS, ["a"]);
    expect(one).toMatchObject({ owners: ["a"], allGames: false });
    expect(withOwners(one, [])).toMatchObject({ owners: [], allGames: true });
  });

  // covers: AC-22, AC-12
  it("is not a pick, but the count still reads X of N", () => {
    expect(pickCount(EMPTY_PICKS)).toBe(0);
    expect(pickCount({ ...EMPTY_PICKS, allGames: true })).toBe(0);
    expect(isFiltering(EMPTY_PICKS)).toBe(true);
    expect(isFiltering({ ...EMPTY_PICKS, allGames: true })).toBe(false);
    expect(isFiltering({ ...EMPTY_PICKS, allGames: true, q: "az" })).toBe(true);
  });

  // covers: AC-22
  it("is the only state where Clear all hides", () => {
    expect(isDefault(EMPTY_PICKS)).toBe(true);
    expect(isDefault({ ...EMPTY_PICKS, q: "--" })).toBe(true);
    expect(isDefault({ ...EMPTY_PICKS, q: "az" })).toBe(false);
    expect(isDefault({ ...EMPTY_PICKS, allGames: true })).toBe(false);
    expect(isDefault({ ...EMPTY_PICKS, owners: ["a"] })).toBe(false);
    expect(isDefault({ ...EMPTY_PICKS, players: [2, 3] })).toBe(false);
  });

  // covers: AC-23
  it("searches inside the default, so an unowned match needs allGames", () => {
    expect(scope({ ...EMPTY_PICKS, q: "mini" })).toEqual([]);
    expect(scope({ ...EMPTY_PICKS, q: "mini", allGames: true })).toEqual([2]);
  });
});

describe("games=all in the address", () => {
  // covers: AC-24
  it("reads exactly games=all, once, with no named owner", () => {
    expect(parse("").allGames).toBe(false);
    expect(parse("games=all").allGames).toBe(true);
    for (const bad of ["ALL", "1", "", "all,owned", "true"]) {
      expect(parse(`games=${bad}`).allGames, bad).toBe(false);
    }
    expect(parse("games=all&games=all").allGames).toBe(false);
  });

  // covers: AC-24
  it("ignores games=all next to a named owner", () => {
    expect(parse("owner=a&games=all")).toMatchObject({
      owners: ["a"],
      allGames: false,
    });
    // An unknown owner is dropped, so games=all counts again.
    expect(parse("owner=z&games=all").allGames).toBe(true);
  });

  // covers: AC-24, AC-20, AC-21
  it("writes games=all only for every game with no named owner", () => {
    expect(writeQuery("", EMPTY_PICKS)).toBe("");
    expect(writeQuery("games=all", EMPTY_PICKS)).toBe("");
    expect(writeQuery("games=junk", EMPTY_PICKS)).toBe("");
    expect(writeQuery("", { ...EMPTY_PICKS, allGames: true })).toBe(
      "games=all",
    );
    expect(
      writeQuery("games=all", {
        ...EMPTY_PICKS,
        owners: ["a"],
        allGames: true,
      }),
    ).toBe("owner=a");
  });

  // covers: AC-24, AC-14
  it("writes games after owner and before players, and round trips", () => {
    const picks: Picks = {
      ...EMPTY_PICKS,
      q: "az",
      allGames: true,
      players: [2, 4],
    };
    const query = writeQuery("utm_source=chat", picks);
    expect(query).toBe("q=az&games=all&players=2-4&utm_source=chat");
    expect(parse(query)).toEqual(picks);
  });
});
