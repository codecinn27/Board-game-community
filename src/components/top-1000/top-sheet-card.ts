import { type SheetCard } from "@/components/game-sheet/sheet-store";
import { type TopGame } from "@/lib/games/top-1000-shared";

/** What the sheet already knows from a row, so it opens in the same frame. */
export function topSheetCard(game: TopGame): SheetCard {
  return {
    id: game.id,
    name: game.name,
    coverTint: game.coverTint,
    coverPath: game.coverPath,
    ownerCount: game.ownerCount,
    avgRecommendation: game.avgRecommendation,
  };
}
