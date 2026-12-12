import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) =>
    ({ penang: "Penang", "kuala-lumpur": "Kuala Lumpur" })[key] ?? key,
}));

const getClaims = vi.fn();
const read = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getClaims },
    from: () => ({ select: () => ({ in: () => read() }) }),
  }),
}));

import { getMemberLocations } from "./members";

beforeEach(() => {
  vi.clearAllMocks();
  getClaims.mockResolvedValue({ data: { claims: { sub: "me" } } });
  read.mockResolvedValue({
    data: [
      { id: "a", location_country: "MY", location_state: "penang" },
      { id: "b", location_country: "SG", location_state: null },
      { id: "c", location_country: null, location_state: null },
    ],
    error: null,
  });
});

describe("getMemberLocations", () => {
  it("formats each member that has a location", async () => {
    expect(await getMemberLocations(["a", "b", "c"], "en")).toEqual({
      a: "Penang, Malaysia",
      b: "Singapore",
    });
  });

  it("gives a visitor nothing and never asks the database", async () => {
    getClaims.mockResolvedValue({ data: null });
    expect(await getMemberLocations(["a"], "en")).toEqual({});
    expect(read).not.toHaveBeenCalled();
  });

  it("gives nothing for no ids", async () => {
    expect(await getMemberLocations([], "en")).toEqual({});
    expect(getClaims).not.toHaveBeenCalled();
  });

  it("gives nothing when the read fails or throws", async () => {
    read.mockResolvedValue({ data: null, error: { code: "x" } });
    expect(await getMemberLocations(["a"], "en")).toEqual({});
    read.mockRejectedValue(new Error("down"));
    expect(await getMemberLocations(["a"], "en")).toEqual({});
  });
});
