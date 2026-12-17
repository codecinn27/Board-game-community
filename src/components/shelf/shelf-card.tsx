import { Clock, Dices, type LucideIcon, Trophy, Users } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { CoverTile } from "@/components/games/cover-tile";
import { RankBadge } from "@/components/games/rank-badge";
import { SheetLink } from "@/components/game-sheet/sheet-link";
import { formatRange } from "@/lib/games/range";
import { type ShelfCard as ShelfCardData } from "@/lib/games/shelf";
import { cn } from "@/lib/utils";

type ShelfCardProps = {
  game: ShelfCardData;
};

const focusRing =
  "outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

// Each card styles itself from the list's `data-layout` (spec 0007, AC-20), so
// a layout change needs no new render. Grid is the base, the rest override it.
const layoutStyles = {
  link: cn(
    "group-data-[layout=list]:grid group-data-[layout=list]:grid-cols-[4rem_minmax(0,1fr)] group-data-[layout=list]:items-center group-data-[layout=list]:gap-x-3 group-data-[layout=list]:gap-y-1 group-data-[layout=list]:rounded-none group-data-[layout=list]:border-b group-data-[layout=list]:py-2.5 md:group-data-[layout=list]:grid-cols-[4.5rem_minmax(0,1fr)]",
  ),
  cover: cn(
    "group-data-[layout=compact]:rounded-lg",
    "group-data-[layout=list]:row-span-2 group-data-[layout=list]:rounded-lg",
    "group-data-[layout=covers]:rounded-lg",
  ),
  name: cn(
    "group-data-[layout=compact]:text-sm group-data-[layout=compact]:leading-5",
    "group-data-[layout=list]:line-clamp-1 group-data-[layout=list]:self-end",
    "group-data-[layout=covers]:sr-only",
  ),
  facts: cn(
    "group-data-[layout=list]:flex-row group-data-[layout=list]:flex-wrap group-data-[layout=list]:gap-x-3 group-data-[layout=list]:gap-y-0 group-data-[layout=list]:self-start",
    "group-data-[layout=covers]:hidden",
  ),
  /** On rows, a fact wraps as a whole, never inside itself. */
  fact: "group-data-[layout=list]:whitespace-nowrap",
  /** Compact keeps the players fact only. */
  notCompact: "group-data-[layout=compact]:hidden",
};

/** What a line shows, and what a screen reader hears when that differs. */
type Fact = { text: string; label?: string };

export function ShelfCard({ game }: ShelfCardProps) {
  const t = useTranslations("shelf.card");
  const format = useFormatter();

  /** Null when either end is unknown: the card then leaves the line out. */
  function fact(
    kind: "players" | "minutes",
    min: number | null,
    max: number | null,
  ): Fact | null {
    const range = formatRange(min, max);
    if (range.kind === "unknown") return null;
    if (range.kind === "single") {
      const values = { count: range.value };
      return kind === "players"
        ? { text: t("players", values) }
        : { text: t("minutes", values), label: t("minutesLabel", values) };
    }
    const values = {
      min: format.number(range.min),
      max: format.number(range.max),
    };
    return {
      text: t(`${kind}Range`, values),
      label: t(`${kind}RangeLabel`, values),
    };
  }

  const players = fact("players", game.playersMin, game.playersMax);
  const minutes = fact("minutes", game.playTimeMin, game.playTimeMax);

  return (
    <SheetLink
      card={{
        id: game.id,
        name: game.name,
        coverTint: game.coverTint,
        coverPath: game.coverPath,
        ownerCount: game.ownerCount,
        avgRecommendation: game.avgRecommendation,
      }}
      className={cn(
        "@container flex flex-col gap-1.5 rounded-xl",
        layoutStyles.link,
        focusRing,
      )}
    >
      <CoverTile
        sizes="(min-width: 1280px) 10vw, (min-width: 768px) 17vw, (min-width: 640px) 33vw, 50vw"
        name={game.name}
        tint={game.coverTint}
        path={game.coverPath}
        className={cn("w-full rounded-xl", layoutStyles.cover)}
      >
        {game.bggRank === null ? null : <RankBadge rank={game.bggRank} />}
      </CoverTile>
      <span
        className={cn(
          "line-clamp-2 leading-6 font-semibold wrap-break-word",
          layoutStyles.name,
        )}
      >
        {game.name}
      </span>
      <span
        className={cn(
          "flex flex-col gap-0.5 text-[13px] leading-5 text-muted-foreground tabular-nums",
          layoutStyles.facts,
        )}
      >
        {players === null ? null : <FactLine icon={Dices} fact={players} />}
        {minutes === null ? null : (
          <FactLine
            icon={Clock}
            fact={minutes}
            className={layoutStyles.notCompact}
          />
        )}
        {game.bggRank === null ? null : (
          <FactLine
            icon={Trophy}
            fact={{
              text: t("bggRank", { rank: format.number(game.bggRank) }),
              label: t("bggRankLabel", { rank: format.number(game.bggRank) }),
            }}
          />
        )}
        <FactLine
          icon={Users}
          fact={{ text: t("owners", { count: game.ownerCount }) }}
          className={layoutStyles.notCompact}
        />
      </span>
    </SheetLink>
  );
}

/** One fact: an icon (dropped on narrow cards) and the words. */
function FactLine({
  icon: Icon,
  fact,
  className,
}: {
  icon: LucideIcon;
  fact: Fact;
  className?: string;
}) {
  return (
    <span
      className={cn("flex items-center gap-1.5", layoutStyles.fact, className)}
    >
      <Icon aria-hidden className="size-3.5 shrink-0 @max-[7.5rem]:hidden" />
      {fact.label === undefined ? (
        <span>{fact.text}</span>
      ) : (
        <>
          <span aria-hidden>{fact.text}</span>
          <span className="sr-only">{fact.label}</span>
        </>
      )}
    </span>
  );
}
