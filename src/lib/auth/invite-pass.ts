import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/** The pass cookie's name and lifetime (spec 0010, AC-13). */
export const INVITE_COOKIE = "invite_pass";
export const INVITE_PASS_MINUTES = 30;
export const INVITE_PASS_SECONDS = INVITE_PASS_MINUTES * 60;

function sha256(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

/** Spaces around a code and capital letters do not matter (spec 0016). */
function normalize(code: string): string {
  return code.trim().toLowerCase();
}

/** Constant time compare: both sides are hashed so lengths always match. */
export function inviteCodeMatches(input: string, expected: string): boolean {
  if (normalize(expected) === "") return false;
  return timingSafeEqual(sha256(normalize(input)), sha256(normalize(expected)));
}

// The code is part of the signed text, so a changed or removed code makes
// every older pass fail without storing anything (spec 0016, AC-7).
function sign(expiry: string, secret: string, code: string): string {
  return createHmac("sha256", secret)
    .update(`${expiry}.${normalize(code)}`)
    .digest("hex");
}

/** `<expiry in ms>.<hex hmac>`, valid for 30 minutes from `now`. */
export function signInvitePass(
  secret: string,
  now: number,
  code: string,
): string {
  const expiry = String(now + INVITE_PASS_SECONDS * 1000);
  return `${expiry}.${sign(expiry, secret, code)}`;
}

/** False for a missing, tampered, malformed, expired, or old code pass. */
export function verifyInvitePass(
  value: string | undefined | null,
  secret: string,
  now: number,
  code: string,
): boolean {
  if (!value || secret === "" || normalize(code) === "") return false;
  const [expiry, signature, ...rest] = value.split(".");
  if (!expiry || !signature || rest.length > 0) return false;
  if (!/^\d{1,16}$/.test(expiry)) return false;
  // Exactly one SHA-256 in hex: Buffer.from ignores a stray last digit.
  if (!/^[0-9a-f]{64}$/.test(signature)) return false;
  const expected = Buffer.from(sign(expiry, secret, code), "hex");
  const given = Buffer.from(signature, "hex");
  if (given.length !== expected.length) return false;
  if (!timingSafeEqual(given, expected)) return false;
  return Number(expiry) > now;
}
