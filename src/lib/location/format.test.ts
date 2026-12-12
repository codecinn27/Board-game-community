import { describe, expect, it } from "vitest";
import { countryName } from "./countries";
import { formatLocation } from "./format";

describe("formatLocation", () => {
  it("joins a Malaysian state and the country", () => {
    expect(
      formatLocation({ country: "MY", state: "penang" }, "en", "Penang"),
    ).toBe("Penang, Malaysia");
  });

  it("uses the page language for the country", () => {
    expect(
      formatLocation({ country: "MY", state: "penang" }, "zh", "槟城"),
    ).toBe("槟城, 马来西亚");
  });

  it("shows only the country elsewhere", () => {
    expect(formatLocation({ country: "SG", state: null }, "en")).toBe(
      "Singapore",
    );
  });

  it("falls back to the country when a Malaysian state name is missing", () => {
    expect(formatLocation({ country: "MY", state: "penang" }, "en")).toBe(
      "Malaysia",
    );
  });

  it("shows nothing without a country", () => {
    expect(formatLocation({ country: null, state: null }, "en")).toBeNull();
  });
});

describe("countryName", () => {
  it("falls back to the code for a code the browser cannot name", () => {
    expect(countryName("ZZ", "en")).toBe("ZZ");
  });
});
