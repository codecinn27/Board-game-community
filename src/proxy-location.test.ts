import { NextRequest, NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Same wiring as proxy.test.ts, plus a member session, to prove the proxy turns
// an unlocated member away from a member page (spec 0019, AC-5).
const { handleIntl } = vi.hoisted(() => ({ handleIntl: vi.fn() }));
vi.mock("next-intl/middleware", () => ({ default: () => handleIntl }));
vi.mock("@/lib/games/detail", () => ({ gameExists: async () => true }));

const { updateSession } = vi.hoisted(() => ({ updateSession: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ updateSession }));

const { default: proxy } = await import("./proxy");

function memberWith(row: unknown) {
  return {
    session: { signedIn: true, viaEmailLink: false },
    userId: "u1",
    supabase: {
      from: () => ({
        select: () => ({
          eq: () => ({ maybeSingle: async () => ({ data: row, error: null }) }),
        }),
      }),
    },
  };
}

beforeEach(() => {
  handleIntl.mockImplementation(() => NextResponse.next());
  updateSession.mockReset();
});

describe("proxy location gate", () => {
  it("redirects an unlocated member on /en/me to the step in the same language", async () => {
    updateSession.mockResolvedValue(
      memberWith({ status: "active", location_country: null }),
    );
    const response = await proxy(
      new NextRequest("http://localhost:3000/zh/me"),
    );
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost:3000/zh/location?next=%2Fme",
    );
  });

  it("lets a member with a location through", async () => {
    updateSession.mockResolvedValue(
      memberWith({ status: "active", location_country: "MY" }),
    );
    const response = await proxy(
      new NextRequest("http://localhost:3000/en/me"),
    );
    expect(response.status).toBe(200);
  });

  it("leaves the shelf open to an unlocated member", async () => {
    updateSession.mockResolvedValue(
      memberWith({ status: "active", location_country: null }),
    );
    const response = await proxy(
      new NextRequest("http://localhost:3000/en/shelf"),
    );
    expect(response.status).toBe(200);
  });

  it("lets a Server Action post through", async () => {
    updateSession.mockResolvedValue(
      memberWith({ status: "active", location_country: null }),
    );
    const response = await proxy(
      new NextRequest("http://localhost:3000/en/games/new", { method: "POST" }),
    );
    expect(response.status).toBe(200);
  });
});
