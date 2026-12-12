// Moves a replaced or removed cover to the recycle bin (spec 0013 AC-22, spec 0023
// AC-7). Takes the admin client as a parameter (type only), because only
// `route.ts`, `actions.ts`, and `src/lib/supabase/**` may import it.

import { type SupabaseClient } from "@supabase/supabase-js";
import { type Database } from "@/lib/supabase/database.types";
import { logFailure } from "./debug";

/**
 * Moves a replaced or removed cover to the private `covers-trash` bucket and
 * records it. The row goes in first, so a file in the bin always has a row for
 * the purge to find. A failure here never undoes the save: the old file just
 * stays in `covers`, a harmless orphan.
 */
export async function trashCover(
  admin: SupabaseClient<Database>,
  path: string,
  gameId: number,
  trashedBy: string | null,
): Promise<void> {
  try {
    const { data: row, error } = await admin
      .from("cover_trash")
      .insert({ path, game_id: gameId, trashed_by: trashedBy })
      .select("id")
      .single();
    if (error) {
      logFailure("database", "insert cover_trash", error);
      return;
    }
    const { error: moveError } = await admin.storage
      .from("covers")
      .move(path, path, { destinationBucket: "covers-trash" });
    if (moveError) {
      logFailure("database", "move cover to covers-trash", moveError);
      await admin.from("cover_trash").delete().eq("id", row.id);
    }
  } catch (error) {
    logFailure("backend", "trashCover unexpected", error);
  }
}
