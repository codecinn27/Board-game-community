"use server";

import { hasLocale } from "@/i18n/routing";
import { buildTopPage, getTopGamesPage } from "@/lib/games/top-1000";
import { isTopPage, type TopPage } from "@/lib/games/top-1000-shared";

export type TopResult = { ok: true; page: TopPage } | { ok: false };

/**
 * One page of the Top 1000 list (spec 0025). A Server Action has no route, so
 * the language comes in as an argument. A bad language or page is refused
 * before any read.
 */
export async function loadTopPage(
  locale: string,
  page: number,
): Promise<TopResult> {
  if (!hasLocale(locale) || !isTopPage(page)) return { ok: false };
  try {
    return {
      ok: true,
      page: buildTopPage(page, await getTopGamesPage(page), locale),
    };
  } catch (error) {
    console.error("loadTopPage failed", error);
    return { ok: false };
  }
}
