import { useFormatter, useTranslations } from "next-intl";
import { SheetLink } from "@/components/game-sheet/sheet-link";
import { CoverTile } from "@/components/games/cover-tile";
import { RankBadge } from "@/components/games/rank-badge";
import { type TopGame } from "@/lib/games/top-1000-shared";
import { cn } from "@/lib/utils";
import { TopFacts } from "./top-facts";
import { topSheetCard } from "./top-sheet-card";

const focusRing =
  "outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

/** One Grid card (spec 0024, AC-5): the cover with a "#N" badge, name, facts. */
export function TopCard({ game }: { game: TopGame }) {
  const t = useTranslations("top1000.row");
  const format = useFormatter();

  return (
    <li data-game-id={game.id} className="scroll-mt-20">
      <SheetLink
        card={topSheetCard(game)}
        className={cn("flex flex-col gap-1.5 rounded-xl", focusRing)}
      >
        <span className="relative block">
          <CoverTile
            sizes="(min-width: 1280px) 13vw, (min-width: 768px) 20vw, (min-width: 640px) 33vw, 50vw"
            name={game.name}
            tint={game.coverTint}
            path={game.coverPath}
            className="w-full rounded-xl"
          />
          <RankBadge rank={game.rank} />
        </span>
        <span className="sr-only">
          {t("rank", { rank: format.number(game.rank) })}
        </span>
        <span className="line-clamp-2 leading-6 font-semibold wrap-break-word">
          {game.name}
        </span>
        {game.subName === null ? null : (
          <span className="-mt-1 line-clamp-1 text-sm wrap-break-word text-muted-foreground">
            {game.subName}
          </span>
        )}
        <span className="flex flex-col gap-0.5 text-[13px] leading-5 text-muted-foreground tabular-nums">
          <TopFacts game={game} />
          {game.ownerCount > 0 ? (
            <span className="w-fit rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
              {t("owned", { count: game.ownerCount })}
            </span>
          ) : null}
        </span>
      </SheetLink>
    </li>
  );
}
