import "server-only";

import { connection } from "next/server";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { type Role } from "./roles";

export type ViewerState =
  | { kind: "guest" }
  | {
      kind: "member";
      id: string;
      email: string | null;
      role: Role;
      status: "active" | "disabled";
      displayName: string | null;
    };

/**
 * Who is looking, from the verified claims (never `getSession()`, which trusts
 * the cookie). Reading it reads cookies, so call it only inside `Suspense`
 * (the nav and the auth pages), never in a cached page body (spec 0010).
 */
export const getViewer = cache(async (): Promise<ViewerState> => {
  // getClaims() reads the clock (Date.now) to check the token's expiry. With
  // Partial Prefetching, cookies are readable during the runtime prefetch but
  // the clock is not, so mark this as request time work first.
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return { kind: "guest" };
  // One indexed profile read. A missing row counts as an active member, never
  // an admin (spec 0013).
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, status, display_name")
    .eq("id", claims.sub)
    .maybeSingle();
  return {
    kind: "member",
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
    role: profile?.role ?? "member",
    status: profile?.status === "disabled" ? "disabled" : "active",
    displayName: profile?.display_name ?? null,
  };
});
