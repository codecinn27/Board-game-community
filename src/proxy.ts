import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";
import { authRedirect } from "@/lib/auth/guards";
import { updateSession } from "@/lib/auth/session";
import { gameExists } from "@/lib/games/detail";
import { locationGate } from "@/lib/location/gate";

const handleIntl = createMiddleware(routing);

const GAME_PATH = new RegExp(
  `^/(${routing.locales.join("|")})/games/([^/]+)/?$`,
);

const LOCALE_PATH = new RegExp(`^/(${routing.locales.join("|")})(/.*)?$`);

export default async function proxy(request: NextRequest) {
  // An unknown game id answers 404 here, before any page streams: a route
  // that prerenders for known ids would otherwise serve its shell with 200
  // on the first request for an id it has not seen (spec 0008, AC-1). The
  // rewrite lands on the catch all, which is the translated 404.
  const match = GAME_PATH.exec(request.nextUrl.pathname);
  // A cached read cannot run here, so this is a plain one-row check. If the
  // database is down the request goes on and the page shows its error block.
  // `/games/new` is the Add page, not a game id (spec 0013, AC-1).
  if (
    match !== null &&
    match[2] !== "new" &&
    !(await gameExists(match[2] ?? ""))
  ) {
    return NextResponse.rewrite(new URL(`/${match[1]}/_missing`, request.url));
  }

  const response = handleIntl(request);
  // An unprefixed path is only being sent to its language; nothing else to do.
  if (response.headers.has("location")) return response;

  // The session refresh runs on this response (spec 0001, spec 0010). It reads
  // the cookie only when one exists, so a visitor costs nothing.
  const { session, userId, supabase } = await updateSession(request, response);
  const parts = LOCALE_PATH.exec(request.nextUrl.pathname);
  const path = parts?.[2] ?? "/";
  // A member with no location is sent to the "Where are you?" step first, for
  // the few pages that need one (spec 0019).
  const target =
    parts === null
      ? null
      : (authRedirect(path, request.nextUrl.searchParams, session) ??
        (await locationGate({
          method: request.method,
          path,
          userId,
          client: supabase,
        })));
  if (parts === null || target === null) return response;

  const [targetPath = "/", query] = target.split("?");
  const url = new URL(
    `/${parts[1]}${targetPath === "/" ? "" : targetPath}`,
    request.url,
  );
  url.search = query ? `?${query}` : "";
  const redirect = NextResponse.redirect(url);
  // Keeps the refreshed session and the language cookie on the redirect.
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}

export const config = {
  // Skips API and auth routes, Next internals, and any path with a dot. The
  // second entry brings game paths back in, so `/games/1.5` gets its 404.
  matcher: ["/((?!api|auth|_next|_vercel|.*\\..*).*)", "/:locale/games/:id"],
};
