import { beforeEach, describe, expect, it, vi } from "vitest";
import { removeInviteCode, saveInviteCode, setMemberRole } from "./actions";

// Spec 0016: the actions pass the database's answer on. Who may do what is
// tested in supabase/tests/database/12_super_admin.test.sql.

const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({
  revalidatePath: (path: string) => revalidatePath(path),
}));
const rpc = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ rpc }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  rpc.mockResolvedValue({ error: null });
});

describe("saveInviteCode", () => {
  it("saves the trimmed code and refreshes the page", async () => {
    expect(await saveInviteCode("  board-night ", "zh")).toEqual({
      status: "ok",
    });
    expect(rpc).toHaveBeenCalledWith("set_invite_code", {
      new_code: "board-night",
    });
    expect(revalidatePath).toHaveBeenCalledWith("/zh/admin/community");
  });

  it("never sends a bad code, so it cannot open joining by accident", async () => {
    for (const code of ["", "     ", "abc", null as unknown as string]) {
      expect(await saveInviteCode(code, "en")).toEqual({ status: "invalid" });
    }
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each([
    ["42501", "forbidden"],
    ["22023", "invalid"],
    ["P0002", "error"],
  ])("maps %s to %s", async (code, status) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    rpc.mockResolvedValue({ error: { code } });
    expect(await saveInviteCode("board-night", "en")).toEqual({ status });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("removeInviteCode", () => {
  it("sends null", async () => {
    expect(await removeInviteCode("en")).toEqual({ status: "ok" });
    expect(rpc).toHaveBeenCalledWith("set_invite_code", { new_code: null });
  });
});

describe("setMemberRole", () => {
  it("calls the database function", async () => {
    expect(await setMemberRole("u1", "admin", "en")).toEqual({ status: "ok" });
    expect(rpc).toHaveBeenCalledWith("set_member_role", {
      target: "u1",
      new_role: "admin",
    });
  });

  it("never asks for the super admin role", async () => {
    const role = "super_admin" as unknown as "admin";
    expect(await setMemberRole("u1", role, "en")).toEqual({
      status: "forbidden",
    });
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each([
    ["42501", "forbidden"],
    ["P0002", "notFound"],
    ["22023", "disabled"],
    ["XX000", "error"],
  ])("maps %s to %s", async (code, status) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    rpc.mockResolvedValue({ error: { code } });
    expect(await setMemberRole("u1", "member", "en")).toEqual({ status });
  });
});
