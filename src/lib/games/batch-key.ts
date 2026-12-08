// The shared key for the batch API (spec 0020, AC-1). Both sides are hashed
// before the constant time compare, so a length difference leaks nothing.

import { createHash, timingSafeEqual } from "node:crypto";
import { requireEnv } from "@/lib/supabase/env";

/** A configured key shorter than this turns the API off. */
export const BATCH_KEY_MIN = 32;

export type BatchKeyState = "off" | "unauthorized" | "ok";

function digest(text: string): Buffer {
  return createHash("sha256").update(text, "utf8").digest();
}

/** Pure: the configured key (or undefined) against the `Authorization` header. */
export function batchKeyState(
  configured: string | undefined,
  header: string | null,
): BatchKeyState {
  let key: string;
  try {
    key = requireEnv(configured, "BATCH_API_KEY");
  } catch {
    return "off";
  }
  if (key.length < BATCH_KEY_MIN) return "off";
  const match = /^Bearer[ ]+(\S+)\s*$/i.exec(header ?? "");
  const sent = match?.[1] ?? "";
  // Compare even when nothing was sent, so the timing is the same.
  const same = timingSafeEqual(digest(sent), digest(key));
  return same && sent !== "" ? "ok" : "unauthorized";
}

/** The 503 or 401 answer for a request, or null when the key is right. */
export function batchKeyFailure(request: Request): Response | null {
  const state = batchKeyState(
    process.env.BATCH_API_KEY,
    request.headers.get("authorization"),
  );
  if (state === "off") {
    return Response.json({ error: "batch_api_off" }, { status: 503 });
  }
  if (state === "unauthorized") {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  return null;
}

/** Any method the route does not serve (no CORS: only n8n calls it). */
export function methodNotAllowed(allow: string): Response {
  return Response.json(
    { error: "method_not_allowed" },
    { status: 405, headers: { Allow: allow } },
  );
}
