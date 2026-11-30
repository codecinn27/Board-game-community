import "server-only";

import { type Role } from "@/lib/auth/roles";
import { type createClient } from "@/lib/supabase/server";
import { MEMBER_PAGE_SIZE } from "./params";

// Reads for the community page. They use the signed in member's client, so the
// database decides who may see what (spec 0016, AC-13). Never cached.

type Client = Awaited<ReturnType<typeof createClient>>;

export type Member = {
  id: string;
  displayName: string;
  email: string;
  role: Role;
  disabled: boolean;
};

/** The current code, or null when joining is open. Throws when unreadable. */
export async function readInviteCode(supabase: Client): Promise<string | null> {
  const { data, error } = await supabase.rpc("get_invite_code");
  if (error) throw new Error(`get_invite_code failed: ${error.code}`);
  // The generated type says text, but SQL null means no code.
  return (data as string | null) ?? null;
}

/** The first `shown` matching members, and how many match in all. */
export async function readMembers(
  supabase: Client,
  search: string,
  shown: number,
): Promise<{ members: Member[]; total: number }> {
  const offsets = Array.from(
    { length: Math.ceil(shown / MEMBER_PAGE_SIZE) },
    (_, page) => page * MEMBER_PAGE_SIZE,
  );
  const pages = await Promise.all(
    offsets.map((page_offset) =>
      supabase.rpc("list_members", { search, page_offset }),
    ),
  );
  const rows = pages.flatMap(({ data, error }) => {
    if (error) throw new Error(`list_members failed: ${error.code}`);
    return data;
  });
  return {
    total: rows[0]?.total ?? 0,
    members: rows.slice(0, shown).map((row) => ({
      id: row.id,
      displayName: row.display_name,
      email: row.email ?? "",
      role: row.role,
      disabled: row.status === "disabled",
    })),
  };
}
