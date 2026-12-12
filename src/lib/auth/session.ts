import { createServerClient } from "@supabase/ssr";
import { type NextRequest, type NextResponse } from "next/server";
import { requireEnv } from "@/lib/supabase/env";
import { type Database } from "@/lib/supabase/database.types";
import { GUEST, sessionFromClaims, type Session } from "./guards";

/** Supabase stores the session in cookies that start with `sb-`. */
function hasSessionCookie(request: NextRequest): boolean {
  return request.cookies.getAll().some(({ name }) => name.startsWith("sb-"));
}

/** The cookie client the proxy builds for a signed in request. */
export type ProxyClient = ReturnType<typeof createServerClient<Database>>;

/** What the proxy learns about a request: who it is, and a client to ask more. */
export type SessionResult = {
  session: Session;
  /** The verified subject of the token, or null for a visitor. */
  userId: string | null;
  /** The cookie client that holds the session; null for a visitor. */
  supabase: ProxyClient | null;
};

const VISITOR: SessionResult = { session: GUEST, userId: null, supabase: null };

/**
 * Refreshes the member's session when its token has expired and writes the new
 * cookies onto `response` (spec 0001, spec 0010). Visitors with no session
 * cookie cost nothing: no client is built.
 */
export async function updateSession(
  request: NextRequest,
  response: NextResponse,
): Promise<SessionResult> {
  if (!hasSessionCookie(request)) return VISITOR;

  const supabase = createServerClient<Database>(
    requireEnv(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      "NEXT_PUBLIC_SUPABASE_URL",
    ),
    requireEnv(
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    ),
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (items, headers) => {
          items.forEach(({ name, value, options }) => {
            request.cookies.set(name, value);
            response.cookies.set(name, value, options);
          });
          // Keeps a CDN from caching a response that carries a session.
          Object.entries(headers ?? {}).forEach(([key, value]) =>
            response.headers.set(key, value),
          );
        },
      },
    },
  );

  const { data } = await supabase.auth.getClaims();
  const session = sessionFromClaims(data?.claims);
  const sub = data?.claims?.sub;
  return {
    session,
    userId: session.signedIn && typeof sub === "string" ? sub : null,
    supabase,
  };
}
