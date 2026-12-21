import { describe, expect, it } from "vitest";
import { scrollDeltaToKeepInPlace } from "./top-1000-scroll";

// Spec 0024, AC-5: switching List and Grid must not move the page.
describe("scrollDeltaToKeepInPlace", () => {
  it("does not scroll when the picker stayed where it was", () => {
    expect(scrollDeltaToKeepInPlace(120, 120)).toBe(0);
  });

  it("does not scroll when nothing was measured before", () => {
    expect(scrollDeltaToKeepInPlace(null, 300)).toBe(0);
  });

  it("ignores sub pixel rounding", () => {
    expect(scrollDeltaToKeepInPlace(120, 120.3)).toBe(0);
  });

  it("scrolls down by the distance the picker moved down", () => {
    expect(scrollDeltaToKeepInPlace(120, 180)).toBe(60);
  });

  it("scrolls up by the distance the picker moved up", () => {
    expect(scrollDeltaToKeepInPlace(120, 40)).toBe(-80);
  });
});
