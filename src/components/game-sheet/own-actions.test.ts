import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const insert = vi.fn();
const remove = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: () => ({
      insert: (values: unknown) => insert(values),
      delete: () => ({ eq: () => ({ eq: () => remove() }) }),
    }),
  }),
}));

const checkMember = vi.fn();
vi.mock("@/lib/auth/member-check", () => ({
  checkMember: () => checkMember(),
}));

vi.mock("@/lib/games/cache", () => ({ revalidateGames: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
  insert.mockResolvedValue({ error: null });
  remove.mockResolvedValue({ error: null });
});

const active = (locationNeeded: boolean) => ({
  status: "active",
  id: "u1",
  displayName: "Mei",
  locationNeeded,
});

describe("markOwned and unmarkOwned (spec 0019, AC-6)", () => {
  it("refuses a member with no location and writes nothing", async () => {
    checkMember.mockResolvedValue(active(true));
    const { markOwned, unmarkOwned } = await import("./own-actions");
    expect(await markOwned(1)).toEqual({ status: "location" });
    expect(await unmarkOwned(1)).toEqual({ status: "location" });
    expect(insert).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
  });

  it("lets a member with a location add and remove an owner", async () => {
    checkMember.mockResolvedValue(active(false));
    const { markOwned, unmarkOwned } = await import("./own-actions");
    expect(await markOwned(1)).toEqual({ status: "owned" });
    expect(await unmarkOwned(1)).toEqual({ status: "notOwned" });
    expect(insert).toHaveBeenCalledWith({ game_id: 1 });
  });

  it("still turns a guest and a read only member away first", async () => {
    const { markOwned } = await import("./own-actions");
    checkMember.mockResolvedValue({ status: "guest" });
    expect(await markOwned(1)).toEqual({ status: "guest" });
    checkMember.mockResolvedValue({ status: "readOnly", id: "u1" });
    expect(await markOwned(1)).toEqual({ status: "readOnly" });
  });
});
