import { describe, expect, it } from "vitest";
import {
  INVITE_PASS_SECONDS,
  inviteCodeMatches,
  signInvitePass,
  verifyInvitePass,
} from "./invite-pass";

const SECRET = "test-secret-with-enough-length-0123456789";
const NOW = 1_800_000_000_000;
const CODE = "Board-Night-1";

describe("inviteCodeMatches", () => {
  it("accepts the right code, ignoring outer spaces", () => {
    expect(inviteCodeMatches("abc-123", "abc-123")).toBe(true);
    expect(inviteCodeMatches("  abc-123 ", "abc-123")).toBe(true);
  });

  it("refuses a wrong, shorter, or longer code", () => {
    expect(inviteCodeMatches("abc-124", "abc-123")).toBe(false);
    expect(inviteCodeMatches("abc", "abc-123")).toBe(false);
    expect(inviteCodeMatches("abc-123-extra", "abc-123")).toBe(false);
  });

  it("ignores capital letters on both sides (spec 0016, AC-6)", () => {
    expect(inviteCodeMatches("board-night-1", CODE)).toBe(true);
    expect(inviteCodeMatches("BOARD-NIGHT-1", CODE)).toBe(true);
  });

  it("refuses everything when no code is configured", () => {
    expect(inviteCodeMatches("", "")).toBe(false);
  });
});

describe("invite pass", () => {
  it("is valid right after signing", () => {
    expect(
      verifyInvitePass(signInvitePass(SECRET, NOW, CODE), SECRET, NOW, CODE),
    ).toBe(true);
  });

  it("lasts 30 minutes and no longer", () => {
    expect(INVITE_PASS_SECONDS).toBe(1800);
    const pass = signInvitePass(SECRET, NOW, CODE);
    expect(verifyInvitePass(pass, SECRET, NOW + 1799 * 1000, CODE)).toBe(true);
    expect(verifyInvitePass(pass, SECRET, NOW + 1800 * 1000, CODE)).toBe(false);
  });

  it("rejects a changed expiry", () => {
    const [, signature] = signInvitePass(SECRET, NOW, CODE).split(".");
    const forged = `${NOW + 10 * 60 * 60 * 1000}.${signature}`;
    expect(verifyInvitePass(forged, SECRET, NOW, CODE)).toBe(false);
  });

  it("rejects a changed signature or another secret", () => {
    const pass = signInvitePass(SECRET, NOW, CODE);
    expect(verifyInvitePass(`${pass}0`, SECRET, NOW, CODE)).toBe(false);
    expect(verifyInvitePass(pass, "another-secret", NOW, CODE)).toBe(false);
  });

  it.each([undefined, null, "", "garbage", "1.2.3", ".abc", "12."])(
    "rejects %j",
    (value) => {
      expect(verifyInvitePass(value, SECRET, NOW, CODE)).toBe(false);
    },
  );

  it("stops working when the code changes (spec 0016, AC-7)", () => {
    const pass = signInvitePass(SECRET, NOW, CODE);
    expect(verifyInvitePass(pass, SECRET, NOW, "next-code-22")).toBe(false);
    expect(verifyInvitePass(pass, SECRET, NOW, "")).toBe(false);
    expect(verifyInvitePass(pass, SECRET, NOW, CODE.toUpperCase())).toBe(true);
  });

  it("rejects everything without a secret", () => {
    expect(verifyInvitePass(signInvitePass("", NOW, CODE), "", NOW, CODE)).toBe(
      false,
    );
  });
});
