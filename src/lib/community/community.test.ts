import { describe, expect, it } from "vitest";
import {
  CODE_ALPHABET,
  checkInviteCode,
  generateInviteCode,
} from "./invite-code";
import { inviteFromHash, joinLink } from "./join-link";
import { parseMemberSearch, parseMemberShown } from "./params";

// Spec 0016, AC-5, 6, 11.

describe("checkInviteCode", () => {
  it("allows 6 to 64 characters after trimming", () => {
    expect(checkInviteCode("  abcdef  ")).toBe("abcdef");
    expect(checkInviteCode("a".repeat(64))).toBe("a".repeat(64));
  });

  it.each(["", "     ", "abcde", " abcde ", "a".repeat(65)])(
    "refuses %j",
    (value) => {
      expect(checkInviteCode(value)).toBeNull();
    },
  );
});

describe("generateInviteCode", () => {
  it("makes 10 characters without the look alikes", () => {
    expect(CODE_ALPHABET).not.toMatch(/[0o1li]/);
    for (let i = 0; i < 50; i += 1) {
      const code = generateInviteCode();
      expect(code).toHaveLength(10);
      expect([...code].every((c) => CODE_ALPHABET.includes(c))).toBe(true);
      expect(checkInviteCode(code)).toBe(code);
    }
  });
});

describe("join link", () => {
  it("puts the code after #, never in the query", () => {
    const link = joinLink("https://shelf.example.com", "zh", "a b&c#d");
    expect(link).toBe(
      "https://shelf.example.com/zh/sign-in?mode=register#invite=a%20b%26c%23d",
    );
    const url = new URL(link);
    expect(url.search).toBe("?mode=register");
    expect(inviteFromHash(url.hash)).toBe("a b&c#d");
  });

  it("keeps a plus sign as a plus sign", () => {
    const { hash } = new URL(joinLink("https://x.test", "en", "a+b+c+d"));
    expect(inviteFromHash(hash)).toBe("a+b+c+d");
  });

  it.each(["", "#", "#invite=", "#other=1"])("finds no code in %j", (hash) => {
    expect(inviteFromHash(hash)).toBeNull();
  });
});

describe("member list query values", () => {
  it("trims the search and takes the first value", () => {
    expect(parseMemberSearch("  mei ")).toBe("mei");
    expect(parseMemberSearch(["a", "b"])).toBe("a");
    expect(parseMemberSearch(undefined)).toBe("");
  });

  it.each([
    [undefined, 50],
    ["abc", 50],
    ["1", 50],
    ["100", 100],
    ["9999", 500],
    ["-50", 50],
    ["75.5", 50],
  ])("clamps shown=%j to %i", (value, shown) => {
    expect(parseMemberShown(value)).toBe(shown);
  });
});
