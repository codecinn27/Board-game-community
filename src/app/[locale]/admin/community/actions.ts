"use server";

import { revalidatePath } from "next/cache";
import { checkInviteCode } from "@/lib/community/invite-code";
import { hasLocale, routing } from "@/i18n/routing";
import { createClient } from "@/lib/supabase/server";

// Spec 0016. Every action uses the signed in member's own client, never the
// secret key, so the database decides who may do it. The code is never logged.

export type CodeResult = { status: "ok" | "invalid" | "forbidden" | "error" };

export type RoleResult = {
  status: "ok" | "forbidden" | "notFound" | "disabled" | "error";
};

/** A Server Action has no route, so the locale arrives as an argument. */
function refresh(locale: string) {
  const known = hasLocale(locale) ? locale : routing.defaultLocale;
  revalidatePath(`/${known}/admin/community`);
}

async function writeCode(
  code: string | null,
  locale: string,
): Promise<CodeResult> {
  try {
    const supabase = await createClient();
    const { error } = await supabase.rpc("set_invite_code", {
      // SQL null removes the code (the generated argument type is strict).
      new_code: code as string,
    });
    if (error) {
      if (error.code === "42501") return { status: "forbidden" };
      if (error.code === "22023") return { status: "invalid" };
      console.error("set_invite_code failed", error.code);
      return { status: "error" };
    }
    refresh(locale);
    return { status: "ok" };
  } catch {
    console.error("set_invite_code failed");
    return { status: "error" };
  }
}

export async function saveInviteCode(
  code: string,
  locale: string,
): Promise<CodeResult> {
  const checked = typeof code === "string" ? checkInviteCode(code) : null;
  // Null must never reach the database from here: it would open joining.
  if (checked === null) return { status: "invalid" };
  return writeCode(checked, locale);
}

export async function removeInviteCode(locale: string): Promise<CodeResult> {
  return writeCode(null, locale);
}

export async function setMemberRole(
  memberId: string,
  role: "member" | "admin",
  locale: string,
): Promise<RoleResult> {
  if (role !== "member" && role !== "admin") return { status: "forbidden" };
  try {
    const supabase = await createClient();
    const { error } = await supabase.rpc("set_member_role", {
      target: memberId,
      new_role: role,
    });
    if (error) {
      if (error.code === "42501") return { status: "forbidden" };
      if (error.code === "P0002") return { status: "notFound" };
      if (error.code === "22023") return { status: "disabled" };
      console.error("set_member_role failed", error.code);
      return { status: "error" };
    }
    refresh(locale);
    return { status: "ok" };
  } catch {
    console.error("set_member_role failed");
    return { status: "error" };
  }
}
