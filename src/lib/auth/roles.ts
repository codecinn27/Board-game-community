import { type Database } from "@/lib/supabase/database.types";

export type Role = Database["public"]["Enums"]["member_role"];

/** A super admin can do everything an admin can (spec 0016, AC-2). */
export function isAdminRole(role: Role | null | undefined): boolean {
  return role === "admin" || role === "super_admin";
}
