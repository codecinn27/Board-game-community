import { type useTranslations } from "next-intl";
import {
  TIME_MAX,
  type PlayerRange,
  type TimeRange,
} from "@/lib/games/shelf-filter";

type Translate = ReturnType<typeof useTranslations<"shelf.filter">>;

/** A player range in words, for `shelf.filter` messages (spec 0021, AC-5). */
export function playersLabel(t: Translate, range: PlayerRange | null): string {
  if (range === null) return t("anyPlayers");
  const [from, to] = range;
  if (from === to) return t("playersValue", { count: from });
  return t("playersRange", { from, to });
}

/** A time range in words (AC-6). */
export function timeLabel(t: Translate, range: TimeRange | null): string {
  if (range === null) return t("anyTime");
  const [from, to] = range;
  if (to >= TIME_MAX) return t("timeFrom", { from });
  if (from === to) return t("timeExact", { count: to });
  if (from === 0) return t("timeUpTo", { to });
  return t("timeRange", { from, to });
}
