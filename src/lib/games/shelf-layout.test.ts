import { describe, expect, it } from "vitest";
import {
  parseShelfLayout,
  SHELF_LAYOUTS,
  shelfLayoutCookie,
} from "./shelf-layout";

// Spec 0007, AC-17, AC-19.

describe("parseShelfLayout", () => {
  // covers: AC-19
  it.each(SHELF_LAYOUTS)("gives %s back", (layout) => {
    expect(parseShelfLayout(layout)).toBe(layout);
  });

  // covers: AC-19
  it.each([undefined, "", "tiles", "large", "List", "GRID", " list"])(
    "gives grid for %j",
    (value) => {
      expect(parseShelfLayout(value)).toBe("grid");
    },
  );
});

describe("SHELF_LAYOUTS", () => {
  // covers: AC-17
  it("is in picker order", () => {
    expect(SHELF_LAYOUTS).toEqual(["grid", "compact", "list", "covers"]);
  });
});

describe("shelfLayoutCookie", () => {
  // covers: AC-19
  it("saves for a year on every path, same site lax", () => {
    expect(shelfLayoutCookie("list")).toBe(
      "shelf-layout=list; Path=/; Max-Age=31536000; SameSite=Lax",
    );
  });
});
