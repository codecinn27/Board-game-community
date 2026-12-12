import { locationGatedPath } from "@/lib/auth/guards";
import { type ProxyClient } from "@/lib/auth/session";
import { needsLocation } from "./rules";

type Read = Pick<ProxyClient, "from">;

/**
 * Where the proxy sends a member who still has no location (spec 0019, AC-5),
 * or null to carry on. The answer has no language prefix.
 *
 * It runs only for a page load (GET or HEAD, never a Server Action post), for
 * a signed in member, on a gated path, and it asks the database once: the page
 * is turned away only when `needsLocation` says so. A failed read lets the
 * request through (AC-13).
 */
export async function locationGate(request: {
  method: string;
  path: string;
  userId: string | null;
  client: Read | null;
}): Promise<string | null> {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  if (!request.userId || !request.client) return null;
  if (!locationGatedPath(request.path)) return null;

  try {
    const { data, error } = await request.client
      .from("profiles")
      .select("status, location_country")
      .eq("id", request.userId)
      .maybeSingle();
    if (error || !data) return null;
    if (!needsLocation(data.status, data.location_country)) return null;
  } catch {
    return null;
  }

  const clean =
    request.path.length > 1 ? request.path.replace(/\/+$/, "") : request.path;
  return `/location?next=${encodeURIComponent(clean)}`;
}
