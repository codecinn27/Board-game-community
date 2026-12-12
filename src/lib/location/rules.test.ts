import { describe, expect, it } from "vitest";
import { needsLocation } from "./rules";

describe("needsLocation", () => {
  it("asks an active member with no country", () => {
    expect(needsLocation("active", null)).toBe(true);
    expect(needsLocation("active", undefined)).toBe(true);
  });

  it("does not ask a member who has a country", () => {
    expect(needsLocation("active", "MY")).toBe(false);
  });

  it("does not ask a disabled member, or when the status is unknown", () => {
    expect(needsLocation("disabled", null)).toBe(false);
    expect(needsLocation(null, null)).toBe(false);
    expect(needsLocation(undefined, null)).toBe(false);
  });
});
