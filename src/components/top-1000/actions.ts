"use server";

import { hasLocale } from "@/i18n/routing";
import { buildTopBlock, getTopGamesBlock } from "@/lib/games/top-1000";
import { isTopOffset, type TopBlock } from "@/lib/games/top-1000-shared";

export type TopResult = { ok: true; block: TopBlock } | { ok: false };

/**
 * One block of the Top 1000 list (spec 0024, AC-7). A Server Action has no
 * route, so the language comes in as an argument. A bad language or offset is
 * refused before any read.
 */
export async function loadTopGames(
  locale: string,
  offset: number,
): Promise<TopResult> {
  if (!hasLocale(locale) || !isTopOffset(offset)) return { ok: false };
  try {
    return {
      ok: true,
      block: buildTopBlock(await getTopGamesBlock(offset), locale),
    };
  } catch (error) {
    console.error("loadTopGames failed", error);
    return { ok: false };
  }
}
