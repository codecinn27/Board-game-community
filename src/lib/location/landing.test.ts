import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { signInDestination } from "./landing";

type Row = { status: string; location_country: string | null } | null;

function client(result: { data: Row; error: unknown } | "throws") {
  return {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => {
            if (result === "throws") throw new Error("down");
            return result;
          },
        }),
      }),
    }),
  } as never;
}

describe("signInDestination", () => {
  it("sends an active member with no location to the step, keeping next", async () => {
    const row = { status: "active", location_country: null };
    expect(
      await signInDestination(client({ data: row, error: null }), "u1", "/me"),
    ).toEqual({ pathname: "/location", query: { next: "/me" } });
  });

  it("sends the step no query when next is the home page", async () => {
    const row = { status: "active", location_country: null };
    expect(
      await signInDestination(client({ data: row, error: null }), "u1", "/"),
    ).toEqual({ pathname: "/location", query: {} });
  });

  it("sends a member with a location straight to next", async () => {
    const row = { status: "active", location_country: "MY" };
    expect(
      await signInDestination(client({ data: row, error: null }), "u1", "/me"),
    ).toEqual({ pathname: "/me" });
  });

  it("sends a disabled member straight to next", async () => {
    const row = { status: "disabled", location_country: null };
    expect(
      await signInDestination(client({ data: row, error: null }), "u1", "/me"),
    ).toEqual({ pathname: "/me" });
  });

  it("goes to next when the read fails, finds no row or throws", async () => {
    expect(
      await signInDestination(
        client({ data: null, error: { code: "x" } }),
        "u1",
        "/me",
      ),
    ).toEqual({ pathname: "/me" });
    expect(
      await signInDestination(client({ data: null, error: null }), "u1", "/me"),
    ).toEqual({ pathname: "/me" });
    expect(await signInDestination(client("throws"), "u1", "/me")).toEqual({
      pathname: "/me",
    });
  });

  it("goes to next when there is no user id", async () => {
    expect(
      await signInDestination(client("throws"), undefined, "/shelf"),
    ).toEqual({ pathname: "/shelf" });
  });

  it("never lands on the step itself as next", async () => {
    const row = { status: "active", location_country: "MY" };
    expect(
      await signInDestination(
        client({ data: row, error: null }),
        "u1",
        "/location",
      ),
    ).toEqual({ pathname: "/" });
  });
});
