"use client";

import {
  Grid3x3,
  Images,
  LayoutGrid,
  List,
  type LucideIcon,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import {
  SHELF_LAYOUTS,
  type ShelfLayout,
  shelfLayoutCookie,
} from "@/lib/games/shelf-layout";
import { cn } from "@/lib/utils";

export type ShelfLayoutLabels = Record<ShelfLayout, string> & {
  /** The group's name, "Shelf layout". */
  label: string;
  /** The sort note on the left, "A to Z". */
  sorted: string;
};

type ShelfLayoutGridProps = {
  /** Read from the cookie on the server, so the first HTML is right. */
  initialLayout: ShelfLayout;
  labels: ShelfLayoutLabels;
  /** The server rendered `<li>` cards. */
  children: ReactNode;
};

const focusRing =
  "outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const icons: Record<ShelfLayout, LucideIcon> = {
  grid: LayoutGrid,
  compact: Grid3x3,
  list: List,
  covers: Images,
};

// Columns per layout, phone / sm / md / xl (spec 0007, AC-20). Full class
// names, so Tailwind can see them.
const columns: Record<ShelfLayout, string> = {
  grid: "grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-6 md:gap-x-4 xl:grid-cols-10",
  compact:
    "grid-cols-3 gap-x-2.5 gap-y-4 sm:grid-cols-4 md:grid-cols-8 md:gap-x-3 md:gap-y-5 xl:grid-cols-12",
  list: "grid-cols-1 md:grid-cols-2 md:gap-x-8 xl:grid-cols-3",
  covers:
    "grid-cols-4 gap-1.5 sm:grid-cols-6 md:grid-cols-8 md:gap-2 xl:grid-cols-12",
};

/** Remembers the pick for a year; `ShelfLoader` reads it on the next visit. */
function saveLayout(layout: ShelfLayout) {
  document.cookie = shelfLayoutCookie(layout);
}

/**
 * The layout picker and the games list (spec 0007, AC-17 to AC-20). A pick
 * only changes `data-layout` on the list, and each card styles itself from it,
 * so switching makes no request. The pick is saved in the `shelf-layout` cookie.
 */
export function ShelfLayoutGrid({
  initialLayout,
  labels,
  children,
}: ShelfLayoutGridProps) {
  const [layout, setLayout] = useState<ShelfLayout>(initialLayout);

  function pick(next: ShelfLayout) {
    setLayout(next);
    saveLayout(next);
  }

  return (
    <div className="flex w-full flex-col gap-3.5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] text-muted-foreground">{labels.sorted}</p>
        <div
          role="group"
          aria-label={labels.label}
          className="flex gap-0.5 rounded-xl bg-muted p-1"
        >
          {SHELF_LAYOUTS.map((value) => {
            const Icon = icons[value];
            return (
              <button
                key={value}
                type="button"
                aria-label={labels[value]}
                aria-pressed={layout === value}
                onClick={() => pick(value)}
                className={cn(
                  "flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground",
                  "aria-pressed:bg-card aria-pressed:text-primary aria-pressed:shadow-sm",
                  focusRing,
                )}
              >
                <Icon aria-hidden className="size-4.5" />
              </button>
            );
          })}
        </div>
      </div>
      <ul
        data-layout={layout}
        className={cn("group grid w-full", columns[layout])}
      >
        {children}
      </ul>
    </div>
  );
}
