import { Clock, Dices } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { type ReactNode } from "react";
import { formatRange } from "@/lib/games/range";
import { type TopGame } from "@/lib/games/top-1000-shared";

type Fact = { icon: ReactNode; text: string; label?: string };

/** The players and time lines, in the shelf's range format; unknown ranges are left out. */
export function useTopFacts(game: TopGame): Fact[] {
  const t = useTranslations("top1000.row");
  const format = useFormatter();

  function fact(
    kind: "players" | "minutes",
    min: number | null,
    max: number | null,
  ): { text: string; label?: string } | null {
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
  const icon = "size-3.5 shrink-0";
  return [
    ...(players === null
      ? []
      : [{ ...players, icon: <Dices aria-hidden className={icon} /> }]),
    ...(minutes === null
      ? []
      : [{ ...minutes, icon: <Clock aria-hidden className={icon} /> }]),
  ];
}

/** The facts as small inline lines. */
export function TopFacts({ game }: { game: TopGame }) {
  const facts = useTopFacts(game);
  return facts.map((fact) => (
    <span
      key={fact.text}
      className="inline-flex items-center gap-1.5 whitespace-nowrap"
    >
      {fact.icon}
      {fact.label === undefined ? (
        <span>{fact.text}</span>
      ) : (
        <>
          <span aria-hidden>{fact.text}</span>
          <span className="sr-only">{fact.label}</span>
        </>
      )}
    </span>
  ));
}
