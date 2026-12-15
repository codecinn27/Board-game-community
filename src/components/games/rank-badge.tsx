import { useFormatter } from "next-intl";
import { cn } from "@/lib/utils";

type RankBadgeProps = {
  rank: number;
  className?: string;
};

/**
 * "#N" on a cover's top left (spec 0007, AC-23, and spec 0024, AC-5). Decorative:
 * the card's own text carries the rank for screen readers. Sits on a solid
 * dark chip so it reads on any cover or tint.
 */
export function RankBadge({ rank, className }: RankBadgeProps) {
  const format = useFormatter();
  return (
    <span
      aria-hidden
      className={cn(
        "absolute top-1.5 left-1.5 z-10 rounded-md bg-neutral-900/85 px-1.5 py-0.5 text-xs leading-4 font-bold text-white tabular-nums shadow-sm",
        className,
      )}
    >
      {`#${format.number(rank)}`}
    </span>
  );
}
