import { describe, expect, it } from "vitest";
import {
  BATCH_MAX_BYTES,
  contentLengthTooLarge,
  decodeCover,
  isBatchEmail,
  normalizeName,
  parseBatchGame,
  parseBatchRequest,
  type ParsedGame,
} from "./batch";
import { COVER_MAX_BYTES } from "./cover-image";

// Spec 0020, AC-2, AC-3, AC-8, AC-10.

const JPEG = [0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4];
const WEBP = [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const b64 = (bytes: number[]) => Buffer.from(bytes).toString("base64");

function body(over: Record<string, unknown> = {}): string {
  return JSON.stringify({
    email: "member@example.com",
    games: [{ name: "Catan" }],
    ...over,
  });
}

function okGame(parsed: ParsedGame) {
  if (!parsed.ok) throw new Error(`expected ok, got ${parsed.error}`);
  return parsed.game;
}

function fieldsOf(parsed: ParsedGame) {
  if (parsed.ok || parsed.error !== "invalid_fields") {
    throw new Error("expected invalid_fields");
  }
  return parsed.fields;
}

describe("parseBatchRequest", () => {
  it("accepts a minimal request", () => {
    const parsed = parseBatchRequest(body());
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.request.email).toBe("member@example.com");
    expect(parsed.request.dryRun).toBe(false);
    expect(parsed.request.games).toHaveLength(1);
  });

  it("reads dry_run", () => {
    const parsed = parseBatchRequest(body({ dry_run: true }));
    expect(parsed.ok && parsed.request.dryRun).toBe(true);
  });

  it.each([
    ["not JSON", "{nope"],
    ["an array body", "[]"],
    ["no email", JSON.stringify({ games: [{ name: "A" }] })],
    ["an email without @", body({ email: "member.example.com" })],
    ["an email with two @", body({ email: "a@b@c" })],
    ["an email with nothing before @", body({ email: "@example.com" })],
    ["a long email", body({ email: `${"a".repeat(250)}@b.co` })],
    ["games not an array", body({ games: { name: "A" } })],
    ["no games", body({ games: [] })],
    [
      "11 games",
      body({ games: Array.from({ length: 11 }, () => ({ name: "A" })) }),
    ],
    ["dry_run as text", body({ dry_run: "yes" })],
  ])("refuses %s with 400 (AC-2)", (_label, text) => {
    const parsed = parseBatchRequest(text);
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.status).toBe(400);
    expect(parsed.error).toBe("invalid_request");
  });

  it("accepts exactly 10 games", () => {
    const games = Array.from({ length: 10 }, (_, i) => ({ name: `G${i}` }));
    expect(parseBatchRequest(body({ games })).ok).toBe(true);
  });

  it("refuses a body over the cap with 413 (AC-2)", () => {
    const parsed = parseBatchRequest(
      body({ pad: "x".repeat(BATCH_MAX_BYTES) }),
    );
    expect(parsed).toEqual({
      ok: false,
      status: 413,
      error: "payload_too_large",
    });
  });

  it("trims the email", () => {
    const parsed = parseBatchRequest(body({ email: "  a@b.co " }));
    expect(parsed.ok && parsed.request.email).toBe("a@b.co");
  });
});

describe("contentLengthTooLarge", () => {
  it("checks the header only when sent", () => {
    expect(contentLengthTooLarge(null)).toBe(false);
    expect(contentLengthTooLarge("100")).toBe(false);
    expect(contentLengthTooLarge(String(BATCH_MAX_BYTES + 1))).toBe(true);
  });
});

describe("isBatchEmail", () => {
  it("needs one @ with text on both sides", () => {
    expect(isBatchEmail("a@b")).toBe(true);
    expect(isBatchEmail("a@")).toBe(false);
    expect(isBatchEmail("   ")).toBe(false);
  });
});

describe("parseBatchGame fields (AC-3)", () => {
  it("normalizes a full game", () => {
    const game = okGame(
      parseBatchGame(
        {
          name: " Brass ",
          name_zh: " 工业革命 ",
          description: " Build. ",
          description_zh: "",
          players_min: 2,
          players_max: "4 ",
          play_time_min: "",
          play_time_max: null,
          extra: "ignored",
        },
        0,
      ),
    );
    expect(game).toMatchObject({
      name: "Brass",
      nameZh: "工业革命",
      description: "Build.",
      descriptionZh: null,
      playersMin: 2,
      playersMax: 4,
      playTimeMin: null,
      playTimeMax: null,
      cover: null,
      coverTint: null,
      tintIgnored: false,
    });
  });

  it.each([
    [{ players_min: 4.5 }, "players_min", "notWholeNumber"],
    [{ players_min: true }, "players_min", "notWholeNumber"],
    [{ play_time_max: [60] }, "play_time_max", "notWholeNumber"],
    [{ players_min: "4.0" }, "players_min", "playersWhole"],
    [{ players_max: 100 }, "players_max", "playersWhole"],
    [{ play_time_min: 0 }, "play_time_min", "playTimeWhole"],
    [{ play_time_min: 1441 }, "play_time_min", "playTimeWhole"],
    [{ players_min: 5, players_max: 2 }, "players_max", "playersOrder"],
    [
      { play_time_min: 90, play_time_max: 30 },
      "play_time_max",
      "playTimeOrder",
    ],
    [{ name: "" }, "name", "nameRequired"],
    [{ name: "x".repeat(201) }, "name", "nameLong"],
    [{ name: "!!!" }, "name", "nameSymbols"],
    [{ name: 5 }, "name", "notString"],
    [{ description: "x".repeat(4001) }, "description", "descriptionLong"],
    [{ name_zh: "字".repeat(201) }, "name_zh", "nameZhLong"],
    [{ name_zh: "：！" }, "name_zh", "nameZhSymbols"],
    [
      { description_zh: "字".repeat(4001) },
      "description_zh",
      "descriptionZhLong",
    ],
    [{ themes: "fantasy" }, "themes", "notString"],
    [
      { feels: Array.from({ length: 31 }, (_, i) => `f${i}`) },
      "feels",
      "tooManyCategories",
    ],
    [{ cover_base64: 12 }, "cover_base64", "notString"],
  ])("%j fails %s with %s", (over, field, code) => {
    const fields = fieldsOf(parseBatchGame({ name: "Catan", ...over }, 3));
    expect(fields[field]).toBe(code);
  });

  it("treats a game that is not an object as a missing name", () => {
    expect(fieldsOf(parseBatchGame("Catan", 0)).name).toBe("nameRequired");
  });

  it("keeps the index and the trimmed name on a failure", () => {
    const parsed = parseBatchGame({ name: " Catan ", players_min: 0 }, 7);
    expect(parsed).toMatchObject({ index: 7, name: "Catan", ok: false });
  });

  it("checks fields before the cover", () => {
    const parsed = parseBatchGame({ name: "", cover_base64: "junk" }, 0);
    expect(parsed.ok === false && parsed.error).toBe("invalid_fields");
  });
});

describe("categories (AC-10)", () => {
  it("trims, lowercases, and dedupes slugs", () => {
    const game = okGame(
      parseBatchGame(
        {
          name: "A",
          feels: [" Strategy ", "strategy", ""],
          mechanics: ["Trading"],
        },
        0,
      ),
    );
    expect(game.feels).toEqual(["strategy"]);
    expect(game.themes).toEqual([]);
    expect(game.mechanics).toEqual(["trading"]);
  });

  it("allows exactly 30 slugs", () => {
    const themes = Array.from({ length: 30 }, (_, i) => `t${i}`);
    expect(
      okGame(parseBatchGame({ name: "A", themes }, 0)).themes,
    ).toHaveLength(30);
  });
});

describe("cover (AC-8)", () => {
  it("accepts JPEG and WebP with or without the data prefix and line breaks", () => {
    const jpeg = decodeCover(`data:image/jpeg;base64,${b64(JPEG)}`);
    expect(jpeg !== null && jpeg !== "bad" && jpeg.kind).toBe("jpeg");
    const text = b64(WEBP);
    const webp = decodeCover(`${text.slice(0, 4)}\n${text.slice(4)}\r\n`);
    expect(webp !== null && webp !== "bad" && webp.kind).toBe("webp");
  });

  it("treats blank text as no cover", () => {
    expect(decodeCover("")).toBeNull();
    expect(decodeCover(" \n ")).toBeNull();
  });

  it.each([
    ["a PNG", b64(PNG)],
    ["non base64 characters", "/9j/4AAQ*"],
    ["a length not a multiple of 4", "/9j/4A"],
    ["padding in the middle", "/9j=4AAQ"],
    ["URL safe base64", b64(JPEG).replace(/\//g, "_") + "_-_-"],
  ])("refuses %s", (_label, text) => {
    expect(decodeCover(text)).toBe("bad");
  });

  it("refuses more than 150 KB of decoded bytes", () => {
    const big = new Uint8Array(COVER_MAX_BYTES + 1);
    big.set(JPEG);
    expect(decodeCover(Buffer.from(big).toString("base64"))).toBe("bad");
    const fits = new Uint8Array(COVER_MAX_BYTES);
    fits.set(JPEG);
    expect(decodeCover(Buffer.from(fits).toString("base64"))).not.toBe("bad");
  });

  it("fails the game with cover_invalid", () => {
    const parsed = parseBatchGame({ name: "A", cover_base64: b64(PNG) }, 2);
    expect(parsed).toEqual({
      index: 2,
      name: "A",
      ok: false,
      error: "cover_invalid",
    });
  });
});

describe("tint (AC-8)", () => {
  it("stores a valid tint in lowercase", () => {
    const game = okGame(
      parseBatchGame({ name: "A", cover_tint: "#8A5A3C" }, 0),
    );
    expect(game.coverTint).toBe("#8a5a3c");
    expect(game.tintIgnored).toBe(false);
  });

  it.each(["8a5a3c", "#fff", "red", 123])("drops %j with a warning", (tint) => {
    const game = okGame(parseBatchGame({ name: "A", cover_tint: tint }, 0));
    expect(game.coverTint).toBeNull();
    expect(game.tintIgnored).toBe(true);
  });

  it("leaves a missing tint null with no warning", () => {
    const game = okGame(parseBatchGame({ name: "A" }, 0));
    expect(game.coverTint).toBeNull();
    expect(game.tintIgnored).toBe(false);
  });
});

describe("normalizeName", () => {
  it("matches the database rule for common names", () => {
    expect(normalizeName("Brass: Birmingham!")).toBe("brassbirmingham");
    expect(normalizeName("工业革命：伯明翰")).toBe("工业革命伯明翰");
    expect(normalizeName("Ticket to Ride + $")).toBe("tickettoride");
  });
});
