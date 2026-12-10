import { useTranslations } from "next-intl";
import { type ShelfCard as ShelfCardData } from "@/lib/games/shelf";
import { type ShelfLayout } from "@/lib/games/shelf-layout";
import { ShelfCard } from "./shelf-card";
import { ShelfLayoutGrid, type ShelfLayoutLabels } from "./shelf-layout-grid";

type ShelfGridProps = {
  games: ShelfCardData[];
  /** The saved layout, read from the cookie by `ShelfLoader`. */
  layout: ShelfLayout;
};

/** The layout picker's words, in the page language. */
export function useShelfLayoutLabels(): ShelfLayoutLabels {
  const t = useTranslations("shelf.layout");
  return {
    label: t("label"),
    sorted: t("sorted"),
    grid: t("grid"),
    compact: t("compact"),
    list: t("list"),
    covers: t("covers"),
  };
}

/** The layout picker and every card, with no filtering (the `/design` previews). */
export function ShelfGrid({ games, layout }: ShelfGridProps) {
  const labels = useShelfLayoutLabels();

  return (
    <ShelfLayoutGrid initialLayout={layout} labels={labels}>
      {games.map((game) => (
        <li key={game.id}>
          <ShelfCard game={game} />
        </li>
      ))}
    </ShelfLayoutGrid>
  );
}
