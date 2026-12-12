"use server";

import { hasLocale } from "@/i18n/routing";
import { getGameDetail } from "@/lib/games/detail";
import { getMemberLocations } from "@/lib/location/members";
import { buildSheetData, type SheetData } from "./sheet-data";

export type SheetResult =
  | { status: "ready"; data: SheetData }
  | { status: "notfound" }
  | { status: "error" };

/**
 * Reads one game and sends the modal everything it shows, as plain data
 * (spec 0008, AC-21). The sheet is drawn by `SheetView`, the same component the
 * page uses, and the read stays behind `getGameDetail`. A Server Action has no
 * route, so the language comes in as an argument, not from the URL.
 */
export async function loadGameSheet(
  id: number,
  locale: string,
): Promise<SheetResult> {
  try {
    if (!hasLocale(locale)) return { status: "notfound" };
    const game = await getGameDetail(String(id), locale);
    if (game === null) return { status: "notfound" };
    // Locations are read for this viewer only, never from the cached game read.
    const locations = await getMemberLocations(
      game.owners.map((owner) => owner.memberId),
      locale,
    );
    return {
      status: "ready",
      data: await buildSheetData(
        game,
        locale,
        `/${locale}/games/${game.id}`,
        locations,
      ),
    };
  } catch (error) {
    console.error("loadGameSheet failed", error);
    return { status: "error" };
  }
}
