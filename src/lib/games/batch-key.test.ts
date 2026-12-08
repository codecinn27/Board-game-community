import { afterEach, describe, expect, it, vi } from "vitest";
import { batchKeyFailure, batchKeyState } from "./batch-key";

// Spec 0020, AC-1.

const KEY = "k".repeat(40);

describe("batchKeyState", () => {
  it("is off when the key is unset, empty, or short", () => {
    expect(batchKeyState(undefined, `Bearer ${KEY}`)).toBe("off");
    expect(batchKeyState("", `Bearer ${KEY}`)).toBe("off");
    expect(batchKeyState("k".repeat(31), `Bearer ${"k".repeat(31)}`)).toBe(
      "off",
    );
  });

  it("accepts the right key, with any case of Bearer", () => {
    expect(batchKeyState(KEY, `Bearer ${KEY}`)).toBe("ok");
    expect(batchKeyState(KEY, `bearer ${KEY}`)).toBe("ok");
  });

  it.each([
    ["no header", null],
    ["an empty header", ""],
    ["a wrong key", `Bearer ${"x".repeat(40)}`],
    ["a key one character short", `Bearer ${KEY.slice(1)}`],
    ["the key without Bearer", KEY],
    ["Basic auth", `Basic ${KEY}`],
    ["Bearer with nothing", "Bearer "],
  ])("refuses %s", (_label, header) => {
    expect(batchKeyState(KEY, header)).toBe("unauthorized");
  });
});

describe("batchKeyFailure", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  const request = (header?: string) =>
    new Request("http://localhost/api/v1/games/batch", {
      method: "POST",
      headers: header ? { authorization: header } : {},
    });

  it("answers 503 batch_api_off when the key is unset", async () => {
    vi.stubEnv("BATCH_API_KEY", "");
    const answer = batchKeyFailure(request(`Bearer ${KEY}`));
    expect(answer?.status).toBe(503);
    expect(await answer?.json()).toEqual({ error: "batch_api_off" });
  });

  it("answers 401 unauthorized for a wrong key", async () => {
    vi.stubEnv("BATCH_API_KEY", KEY);
    const answer = batchKeyFailure(request("Bearer nope"));
    expect(answer?.status).toBe(401);
    expect(await answer?.json()).toEqual({ error: "unauthorized" });
    expect(answer?.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("passes the right key", () => {
    vi.stubEnv("BATCH_API_KEY", KEY);
    expect(batchKeyFailure(request(`Bearer ${KEY}`))).toBeNull();
  });
});
