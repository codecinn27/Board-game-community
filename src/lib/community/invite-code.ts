// Rules for the invite code (spec 0016). Pure, so the browser can use them too.

export const CODE_MIN = 6;
export const CODE_MAX = 64;
export const GENERATED_LENGTH = 10;

/** Lower case letters and digits, without the look alikes `0 o 1 l i`. */
export const CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

/** The trimmed code, or null when its length is not allowed (AC-6). */
export function checkInviteCode(value: string): string | null {
  const code = value.trim();
  // By code point, which is how Postgres counts characters.
  const length = Array.from(code).length;
  return length >= CODE_MIN && length <= CODE_MAX ? code : null;
}

/** A random 10 character code, made in the browser. */
export function generateInviteCode(): string {
  // Bytes at or above the limit are thrown away, so every letter is as likely.
  const limit = 256 - (256 % CODE_ALPHABET.length);
  let code = "";
  while (code.length < GENERATED_LENGTH) {
    for (const byte of crypto.getRandomValues(
      new Uint8Array(GENERATED_LENGTH),
    )) {
      if (byte >= limit || code.length === GENERATED_LENGTH) continue;
      code += CODE_ALPHABET.charAt(byte % CODE_ALPHABET.length);
    }
  }
  return code;
}
