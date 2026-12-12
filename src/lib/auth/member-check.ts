import "server-only";

import { type createClient } from "@/lib/supabase/server";
import { needsLocation } from "@/lib/location/rules";
import { isAdminRole } from "./roles";

type Client = Awaited<ReturnType<typeof createClient>>;

export type MemberCheck =
  | { status: "guest" }
  | { status: "readOnly"; id: string }
  | {
      status: "active";
      id: string;
      displayName: string | null;
      /** No location yet: member writes are turned away (spec 0019, AC-6). */
      locationNeeded: boolean;
    };

export type AdminCheck =
  | { status: "guest" }
  | { status: "forbidden" }
  | { status: "admin"; id: string };

/**
 * Whether the caller is an active admin or super admin, from the verified claims and the
 * profile row. Run this before using the secret key on an admin's behalf.
 */
export async function checkAdmin(supabase: Client): Promise<AdminCheck> {
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims.sub;
  if (!id) return { status: "guest" };
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, status")
    .eq("id", id)
    .maybeSingle();
  if (isAdminRole(profile?.role) && profile?.status === "active") {
    return { status: "admin", id };
  }
  return { status: "forbidden" };
}

export type SuperAdminCheck =
  | { status: "guest" }
  | { status: "forbidden" }
  | { status: "superAdmin"; id: string };

/**
 * Whether the caller is the active super admin (spec 0013 amendment, AC-36),
 * read the same way as `checkAdmin`. The database policy checks it again.
 */
export async function checkSuperAdmin(
  supabase: Client,
): Promise<SuperAdminCheck> {
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims.sub;
  if (!id) return { status: "guest" };
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, status")
    .eq("id", id)
    .maybeSingle();
  if (profile?.role === "super_admin" && profile.status === "active") {
    return { status: "superAdmin", id };
  }
  return { status: "forbidden" };
}

/**
 * Who is calling a Server Action, from the verified claims and the member's
 * own profile row (never user editable metadata). A missing profile counts as
 * an active member (spec 0013).
 */
export async function checkMember(supabase: Client): Promise<MemberCheck> {
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims.sub;
  if (!id) return { status: "guest" };
  const { data: profile } = await supabase
    .from("profiles")
    .select("status, display_name, location_country")
    .eq("id", id)
    .maybeSingle();
  if (profile?.status === "disabled") return { status: "readOnly", id };
  return {
    status: "active",
    id,
    displayName: profile?.display_name ?? null,
    // A missing profile is not turned away: only a real, empty one is.
    locationNeeded: profile
      ? needsLocation(profile.status, profile.location_country)
      : false,
  };
}
