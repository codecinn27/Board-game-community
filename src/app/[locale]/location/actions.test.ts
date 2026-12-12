import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const getClaims = vi.fn();
const update = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getClaims },
    from: () => ({
      update: (values: unknown) => ({
        eq: () => ({ select: async () => update(values) }),
      }),
    }),
  }),
}));

// Redirects throw in Next; here they throw a plain marker with the target.
vi.mock("@/i18n/navigation", () => ({
  redirect: (target: unknown) => {
    throw new Error(`REDIRECT ${JSON.stringify(target)}`);
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  getClaims.mockResolvedValue({ data: { claims: { sub: "member-1" } } });
  update.mockResolvedValue({ data: [{ id: "member-1" }], error: null });
});

function form(values: Record<string, string>) {
  const data = new FormData();
  Object.entries({ locale: "en", mode: "me", ...values }).forEach(
    ([key, value]) => data.set(key, value),
  );
  return data;
}

async function run(values: Record<string, string>) {
  const { saveLocation } = await import("./actions");
  return saveLocation({}, form(values));
}

describe("saveLocation", () => {
  it("saves a Malaysian state on the profile and answers ok", async () => {
    const result = await run({
      locationCountry: "MY",
      locationState: "penang",
    });
    expect(update).toHaveBeenCalledWith({
      location_country: "MY",
      location_state: "penang",
    });
    expect(result.ok).toBe(true);
  });

  it("clears the state in the same update when moving abroad", async () => {
    await run({ locationCountry: "SG", locationState: "" });
    expect(update).toHaveBeenCalledWith({
      location_country: "SG",
      location_state: null,
    });
  });

  it("asks for a pick, keeping what was posted, and writes nothing", async () => {
    const result = await run({ locationCountry: "", locationState: "" });
    expect(result.fields).toEqual({ location: "locationRequired" });
    expect(update).not.toHaveBeenCalled();
  });

  it("refuses an unknown state", async () => {
    const result = await run({
      locationCountry: "MY",
      locationState: "atlantis",
    });
    expect(result.fields).toEqual({ location: "locationInvalid" });
    expect(update).not.toHaveBeenCalled();
  });

  it("fails with a generic error when nobody is signed in", async () => {
    getClaims.mockResolvedValue({ data: null });
    const result = await run({ locationCountry: "SG", locationState: "" });
    expect(result.error).toBe("generic");
    expect(update).not.toHaveBeenCalled();
  });

  it("fails with a generic error when no row was updated", async () => {
    update.mockResolvedValue({ data: [], error: null });
    const result = await run({ locationCountry: "SG", locationState: "" });
    expect(result.error).toBe("generic");
  });

  it("in step mode goes on to next, in the member's language", async () => {
    await expect(
      run({
        mode: "step",
        locale: "zh",
        next: "/me",
        locationCountry: "SG",
        locationState: "",
      }),
    ).rejects.toThrow('REDIRECT {"href":"/me","locale":"zh"}');
  });

  it("in step mode never goes back to the step", async () => {
    await expect(
      run({
        mode: "step",
        next: "/location",
        locationCountry: "SG",
        locationState: "",
      }),
    ).rejects.toThrow('REDIRECT {"href":"/","locale":"en"}');
  });
});
