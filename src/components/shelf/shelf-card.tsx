import { Clock, Dices, type LucideIcon, Users } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { CoverTile } from "@/components/games/cover-tile";
import { SheetLink } from "@/components/game-sheet/sheet-link";
import { formatRange } from "@/lib/games/range";
import { type ShelfCard as ShelfCardData } from "@/lib/games/shelf";
import { cn } from "@/lib/utils";

type ShelfCardProps = {
  game: ShelfCardData;
};

const focusRing =
  "outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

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
      className={cn("@container flex flex-col gap-1.5 rounded-xl", focusRing)}
    >
      <CoverTile
        name={game.name}
        tint={game.coverTint}
        path={game.coverPath}
        className="w-full rounded-xl"
      />
      {/* Two lines of room, so the facts line up across a row. */}
      <span className="line-clamp-2 min-h-12 leading-6 font-semibold">
        {game.name}
      </span>
      <span className="flex flex-col gap-0.5 text-[13px] leading-5 text-muted-foreground tabular-nums">
        {players === null ? null : <FactLine icon={Dices} fact={players} />}
        {minutes === null ? null : <FactLine icon={Clock} fact={minutes} />}
        <FactLine
          icon={Users}
          fact={{ text: t("owners", { count: game.ownerCount }) }}
        />
      </span>
    </SheetLink>
  );
}

/** One fact: an icon (dropped on narrow cards) and the words. */
function FactLine({ icon: Icon, fact }: { icon: LucideIcon; fact: Fact }) {
  return (
    <span className="flex items-center gap-1.5">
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
