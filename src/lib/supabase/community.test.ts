import { beforeEach, describe, expect, it, vi } from "vitest";
import { getInviteSetting } from "./community";

// Spec 0016, AC-10: only a readable row with null means open.

vi.mock("server-only", () => ({}));
const maybeSingle = vi.fn();
const createAdminClient = vi.fn();
vi.mock("./admin", () => ({
  createAdminClient: () => createAdminClient(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  createAdminClient.mockReturnValue({
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }),
  });
});

describe("getInviteSetting", () => {
  it("reads a code", async () => {
    maybeSingle.mockResolvedValue({
      data: { invite_code: "board-night" },
      error: null,
    });
    expect(await getInviteSetting()).toEqual({
      state: "code",
      code: "board-night",
    });
  });

  it("is open when the row holds null", async () => {
    maybeSingle.mockResolvedValue({
      data: { invite_code: null },
      error: null,
    });
    expect(await getInviteSetting()).toEqual({ state: "open" });
  });

  it.each([
    ["there is no row", { data: null, error: null }],
    ["the read fails", { data: null, error: { code: "42P01" } }],
  ])("is unknown when %s", async (_label, answer) => {
    maybeSingle.mockResolvedValue(answer);
    expect(await getInviteSetting()).toEqual({ state: "unknown" });
  });

  it("is unknown when the client cannot be made", async () => {
    createAdminClient.mockImplementation(() => {
      throw new Error("Missing environment variable SUPABASE_SECRET_KEY");
    });
    expect(await getInviteSetting()).toEqual({ state: "unknown" });
  });
});
