import { describe, expect, it } from "vitest";
import { checkLocation } from "./validate";

describe("checkLocation", () => {
  it("accepts Malaysia with a state or territory", () => {
    expect(checkLocation("MY", "penang")).toEqual({
      value: { country: "MY", state: "penang" },
    });
    expect(checkLocation(" MY ", " kuala-lumpur ")).toEqual({
      value: { country: "MY", state: "kuala-lumpur" },
    });
  });

  it("accepts another country with no state", () => {
    expect(checkLocation("SG", "")).toEqual({
      value: { country: "SG", state: null },
    });
  });

  it("asks for a pick when the country is empty", () => {
    expect(checkLocation("", "")).toEqual({ error: "locationRequired" });
  });

  it("asks for a state when Malaysia has none", () => {
    expect(checkLocation("MY", "")).toEqual({ error: "locationRequired" });
  });

  it("refuses an unknown state, an unknown or lowercase country", () => {
    expect(checkLocation("MY", "atlantis")).toEqual({
      error: "locationInvalid",
    });
    expect(checkLocation("ZZ", "")).toEqual({ error: "locationInvalid" });
    expect(checkLocation("sg", "")).toEqual({ error: "locationInvalid" });
  });

  it("refuses a state outside Malaysia", () => {
    expect(checkLocation("SG", "penang")).toEqual({
      error: "locationInvalid",
    });
  });
});
