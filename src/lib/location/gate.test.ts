import { describe, expect, it, vi } from "vitest";
import { locationGate } from "./gate";

type Row = { status: string; location_country: string | null } | null;

function client(result: { data: Row; error: unknown } | "throws") {
  const maybeSingle = vi.fn(async () => {
    if (result === "throws") throw new Error("down");
    return result;
  });
  return {
    read: maybeSingle,
    client: {
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }),
    } as never,
  };
}

const unlocated = {
  data: { status: "active", location_country: null },
  error: null,
};

function ask(
  over: Partial<Parameters<typeof locationGate>[0]>,
  result: Parameters<typeof client>[0] = unlocated,
) {
  const fake = client(result);
  return {
    fake,
    answer: locationGate({
      method: "GET",
      path: "/me",
      userId: "u1",
      client: fake.client,
      ...over,
    }),
  };
}

describe("locationGate", () => {
  it("sends an unlocated member on a gated page to the step, keeping the page", async () => {
    expect(await ask({ path: "/me" }).answer).toBe("/location?next=%2Fme");
    expect(await ask({ path: "/games/new" }).answer).toBe(
      "/location?next=%2Fgames%2Fnew",
    );
    expect(await ask({ path: "/admin/review/" }).answer).toBe(
      "/location?next=%2Fadmin%2Freview",
    );
  });

  it("also turns away a HEAD request", async () => {
    expect(await ask({ method: "HEAD" }).answer).toBe("/location?next=%2Fme");
  });

  it("never touches a Server Action post", async () => {
    const { fake, answer } = ask({ method: "POST" });
    expect(await answer).toBeNull();
    expect(fake.read).not.toHaveBeenCalled();
  });

  it("leaves open pages alone without asking the database", async () => {
    for (const path of ["/", "/shelf", "/games/3", "/location", "/privacy"]) {
      const { fake, answer } = ask({ path });
      expect(await answer).toBeNull();
      expect(fake.read).not.toHaveBeenCalled();
    }
  });

  it("leaves a visitor alone", async () => {
    expect(await ask({ userId: null, client: null }).answer).toBeNull();
  });

  it("lets a member with a location, or a disabled member, through", async () => {
    const located = {
      data: { status: "active", location_country: "MY" },
      error: null,
    };
    const disabled = {
      data: { status: "disabled", location_country: null },
      error: null,
    };
    expect(await ask({}, located).answer).toBeNull();
    expect(await ask({}, disabled).answer).toBeNull();
  });

  it("lets the request through when the read fails or finds no row", async () => {
    expect(
      await ask({}, { data: null, error: { code: "x" } }).answer,
    ).toBeNull();
    expect(await ask({}, { data: null, error: null }).answer).toBeNull();
    expect(await ask({}, "throws").answer).toBeNull();
  });
});
