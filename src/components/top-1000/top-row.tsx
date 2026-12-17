import { useFormatter, useTranslations } from "next-intl";
import { SheetLink } from "@/components/game-sheet/sheet-link";
import { CoverTile } from "@/components/games/cover-tile";
import { type TopGame } from "@/lib/games/top-1000-shared";
import { cn } from "@/lib/utils";
import { TopFacts } from "./top-facts";
import { topSheetCard } from "./top-sheet-card";

const focusRing =
  "outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

/** One List row (spec 0024, AC-4): rank, cover, name, facts, and an owned chip. */
export function TopRow({ game }: { game: TopGame }) {
  const t = useTranslations("top1000.row");
  const format = useFormatter();

  return (
    <li data-game-id={game.id} className="scroll-mt-20 border-b">
      <SheetLink
        card={topSheetCard(game)}
        className={cn(
          "grid grid-cols-[3.5rem_4rem_minmax(0,1fr)] items-center gap-x-3 rounded-xl py-2.5 md:grid-cols-[4rem_4.5rem_minmax(0,1fr)] md:gap-x-4",
          focusRing,
        )}
      >
        {/* Flex end: a rank wider than its column ("1,000") grows to the
            left, into the page gutter, never over the cover. */}
        <span className="flex justify-end text-2xl leading-none font-bold whitespace-nowrap text-primary tabular-nums md:text-3xl">
          <span className="sr-only">
            {t("rank", { rank: format.number(game.rank) })}
          </span>
          <span aria-hidden>{format.number(game.rank)}</span>
        </span>
        <CoverTile
          sizes="72px"
          name={game.name}
          tint={game.coverTint}
          path={game.coverPath}
          className="w-full rounded-lg"
        />
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="line-clamp-2 leading-6 font-semibold wrap-break-word">
            {game.name}
          </span>
          {game.subName === null ? null : (
            <span className="line-clamp-1 text-sm wrap-break-word text-muted-foreground">
              {game.subName}
            </span>
          )}
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] leading-5 text-muted-foreground tabular-nums">
            <TopFacts game={game} />
            {game.ownerCount > 0 ? (
              <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium whitespace-nowrap text-secondary-foreground">
                {t("owned", { count: game.ownerCount })}
              </span>
            ) : null}
          </span>
        </span>
      </SheetLink>
    </li>
  );
}
