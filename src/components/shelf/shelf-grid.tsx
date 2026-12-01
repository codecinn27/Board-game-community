import { useTranslations } from "next-intl";
import { type ShelfCard as ShelfCardData } from "@/lib/games/shelf";
import { type ShelfLayout } from "@/lib/games/shelf-layout";
import { ShelfCard } from "./shelf-card";
import { ShelfLayoutGrid } from "./shelf-layout-grid";

type ShelfGridProps = {
  games: ShelfCardData[];
  /** The saved layout, read from the cookie by `ShelfLoader`. */
  layout: ShelfLayout;
};

/** The layout picker and the cards, rendered once on the server (spec 0007, AC-17). */
export function ShelfGrid({ games, layout }: ShelfGridProps) {
  const t = useTranslations("shelf.layout");

  return (
    <ShelfLayoutGrid
      initialLayout={layout}
      labels={{
        label: t("label"),
        sorted: t("sorted"),
        grid: t("grid"),
        compact: t("compact"),
        list: t("list"),
        covers: t("covers"),
      }}
    >
      {games.map((game) => (
        <li key={game.id}>
          <ShelfCard game={game} />
        </li>
      ))}
    </ShelfLayoutGrid>
  );
}
