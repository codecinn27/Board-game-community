import { describe, expect, it } from "vitest";
import { fetchAll } from "./fetch-all";

const table = Array.from({ length: 2500 }, (_, i) => i);
const page = (from: number, to: number) =>
  Promise.resolve({ data: table.slice(from, to + 1), error: null });

describe("fetchAll", () => {
  it("reads past the 1,000 row limit", async () => {
    expect((await fetchAll(page)).data).toEqual(table);
  });

  it("asks once more when the last page is exactly full", async () => {
    let calls = 0;
    const { data } = await fetchAll((from, to) => {
      calls += 1;
      return Promise.resolve({
        data: table.slice(0, 1000).slice(from, to + 1),
        error: null,
      });
    });
    expect(data).toHaveLength(1000);
    expect(calls).toBe(2);
  });

  it("stops at the first error", async () => {
    const { error } = await fetchAll((from, to) =>
      from === 0
        ? page(from, to)
        : Promise.resolve({ data: null, error: { message: "down" } }),
    );
    expect(error).toEqual({ message: "down" });
  });
});
