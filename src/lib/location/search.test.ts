import { describe, expect, it } from "vitest";
import { COUNTRY_CODES } from "./countries";
import { buildOptions, filterOptions, findOption } from "./search";
import { STATE_ENGLISH_NAMES } from "./states";

const english = buildOptions("en", (key) => STATE_ENGLISH_NAMES[key]);
const chinese = buildOptions("zh", (key) => `州${key}`);

describe("buildOptions", () => {
  it("lists 13 states, 3 territories, then every other country", () => {
    const count = (group: string) =>
      english.filter((option) => option.group === group).length;
    expect(count("states")).toBe(13);
    expect(count("territories")).toBe(3);
    expect(count("countries")).toBe(COUNTRY_CODES.length - 1);
    expect(english.slice(0, 13).every((o) => o.group === "states")).toBe(true);
    expect(english.some((o) => o.id === "MY")).toBe(false);
  });

  it("sorts countries A to Z in the page language", () => {
    const names = english.filter((o) => o.group === "countries");
    const sorted = [...names].sort((a, b) => a.label.localeCompare(b.label));
    expect(names.map((o) => o.label)).toEqual(sorted.map((o) => o.label));
  });
});

describe("filterOptions", () => {
  it("returns everything for an empty query", () => {
    expect(filterOptions(english, "  ")).toHaveLength(english.length);
  });

  it("ignores capitals", () => {
    expect(filterOptions(english, "PENANG").map((o) => o.id)).toEqual([
      "MY:penang",
    ]);
  });

  it("finds a state by its aliases", () => {
    expect(filterOptions(english, "kl").map((o) => o.id)).toContain(
      "MY:kuala-lumpur",
    );
    expect(filterOptions(english, "pulau pinang").map((o) => o.id)).toEqual([
      "MY:penang",
    ]);
    expect(filterOptions(english, "malacca").map((o) => o.id)).toEqual([
      "MY:melaka",
    ]);
    expect(filterOptions(english, "n9").map((o) => o.id)).toEqual([
      "MY:negeri-sembilan",
    ]);
  });

  it("matches the English name on a Chinese page", () => {
    expect(filterOptions(chinese, "penang").map((o) => o.id)).toEqual([
      "MY:penang",
    ]);
    expect(filterOptions(chinese, "singapore").map((o) => o.id)).toEqual([
      "SG",
    ]);
  });

  it("matches the Chinese name on a Chinese page", () => {
    expect(filterOptions(chinese, "日本").map((o) => o.id)).toContain("JP");
  });

  it("returns nothing when no place matches", () => {
    expect(filterOptions(english, "zzzzzz")).toEqual([]);
  });
});

describe("findOption", () => {
  it("finds the row for a stored location", () => {
    expect(findOption(english, "MY", "penang")?.id).toBe("MY:penang");
    expect(findOption(english, "SG", null)?.id).toBe("SG");
  });

  it("returns nothing for no country", () => {
    expect(findOption(english, null, null)).toBeUndefined();
  });
});
