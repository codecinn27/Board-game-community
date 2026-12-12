import { describe, expect, it } from "vitest";
import { afterLocationNext, locationStepHref } from "./next";

describe("afterLocationNext", () => {
  it("keeps a safe path", () => {
    expect(afterLocationNext("/me")).toBe("/me");
    expect(afterLocationNext("/games/12")).toBe("/games/12");
  });

  it("turns anything unsafe or empty into the home page", () => {
    expect(afterLocationNext("https://evil.com")).toBe("/");
    expect(afterLocationNext("//evil.com")).toBe("/");
    expect(afterLocationNext(undefined)).toBe("/");
    expect(afterLocationNext("")).toBe("/");
  });

  it("never sends the member back to the step itself", () => {
    expect(afterLocationNext("/location")).toBe("/");
    expect(afterLocationNext("/location/")).toBe("/");
    expect(afterLocationNext("/location?next=/me")).toBe("/");
  });
});

describe("locationStepHref", () => {
  it("carries the page the member was turned away from", () => {
    expect(locationStepHref("/me")).toEqual({
      pathname: "/location",
      query: { next: "/me" },
    });
  });

  it("leaves the query out for the home page", () => {
    expect(locationStepHref("/")).toEqual({ pathname: "/location", query: {} });
    expect(locationStepHref("/location")).toEqual({
      pathname: "/location",
      query: {},
    });
  });
});
