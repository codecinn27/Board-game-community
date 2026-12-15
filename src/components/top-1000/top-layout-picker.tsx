"use client";

import { LayoutGrid, List, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { TOP_LAYOUTS, type TopLayout } from "@/lib/games/top-1000-layout";
import { cn } from "@/lib/utils";

const icons: Record<TopLayout, LucideIcon> = { list: List, grid: LayoutGrid };

type TopLayoutPickerProps = {
  /** Null until the cookie is read: no button looks pressed (AC-5). */
  layout: TopLayout | null;
  onPick: (layout: TopLayout) => void;
};

/** List or Grid: a single choice group of two icon buttons (spec 0024, AC-5). */
export function TopLayoutPicker({ layout, onPick }: TopLayoutPickerProps) {
  const t = useTranslations("top1000.layout");
  return (
    <div
      role="group"
      aria-label={t("label")}
      className="flex w-fit gap-0.5 rounded-xl bg-muted p-1"
    >
      {TOP_LAYOUTS.map((value) => {
        const Icon = icons[value];
        return (
          <button
            key={value}
            type="button"
            aria-label={t(value)}
            aria-pressed={layout === value}
            onClick={() => onPick(value)}
            className={cn(
              "flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground",
              "aria-pressed:bg-card aria-pressed:text-primary aria-pressed:shadow-sm",
              "outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
            )}
          >
            <Icon aria-hidden className="size-4.5" />
          </button>
        );
      })}
    </div>
  );
}
