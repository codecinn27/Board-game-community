import "server-only";

import { createAdminClient } from "./admin";

/**
 * Who may join (spec 0016). `unknown` means the setting could not be read, and
 * is always treated as closed.
 */
export type InviteSetting =
  { state: "code"; code: string } | { state: "open" } | { state: "unknown" };

/**
 * Read with the secret key, because no browser may read the code, and never
 * cached, so a changed code counts at once. The code is never logged.
 */
export async function getInviteSetting(): Promise<InviteSetting> {
  try {
    const { data, error } = await createAdminClient()
      .from("community_settings")
      .select("invite_code")
      .eq("id", true)
      .maybeSingle();
    if (error || !data) {
      console.error("invite setting unreadable", error?.code ?? "no row");
      return { state: "unknown" };
    }
    return data.invite_code === null
      ? { state: "open" }
      : { state: "code", code: data.invite_code };
  } catch (error) {
    console.error(
      "invite setting unreadable",
      error instanceof Error ? error.message : "unknown error",
    );
    return { state: "unknown" };
  }
}
