"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { type MouseEvent } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { TOP_PAGES, topPageRange } from "@/lib/games/top-1000-shared";
import { cn } from "@/lib/utils";

const PAGES = Array.from({ length: TOP_PAGES }, (_, index) => index + 1);

const gridClass = "grid grid-cols-5 gap-1.5 md:grid-cols-10 md:gap-2";

const focusRing =
  "outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

/** A plain left click moves in the page; a modifier click keeps the normal link. */
export function isPlainClick(event: MouseEvent<HTMLAnchorElement>): boolean {
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

type TopPagePickerProps = {
  page: number;
  /** The link to a page, so open in new tab and copy link work. */
  hrefFor: (page: number) => string;
  onPick: (page: number) => void;
};

/**
 * The ten page chips (spec 0025, Option 1 "Rank grid"): page number over its
 * rank range, five per row on a phone and ten from `md`. Each chip is a real
 * link; a plain click calls `onPick` instead of loading the page again.
 */
export function TopPagePicker({ page, hrefFor, onPick }: TopPagePickerProps) {
  const t = useTranslations("top1000.pages");
  return (
    <nav aria-label={t("label")} className="flex scroll-mt-20 flex-col gap-2">
      <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {t("jump")}
      </span>
      <ul className={gridClass}>
        {PAGES.map((value) => {
          const current = value === page;
          const range = topPageRange(value);
          return (
            <li key={value}>
              <a
                href={hrefFor(value)}
                aria-current={current ? "page" : undefined}
                aria-label={t("chip", { page: value, range })}
                onClick={(event) => {
                  if (!isPlainClick(event)) return;
                  event.preventDefault();
                  onPick(value);
                }}
                className={cn(
                  "flex min-h-13 flex-col items-center justify-center gap-px rounded-xl border px-0 py-1 tabular-nums transition-colors",
                  focusRing,
                  current
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground hover:bg-accent",
                )}
              >
                <span className="text-base leading-tight font-bold">
                  {value}
                </span>
                <span
                  className={cn(
                    "text-[10.5px] leading-tight tracking-tight whitespace-nowrap",
                    current
                      ? "text-primary-foreground"
                      : "text-muted-foreground",
                  )}
                >
                  {range}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

type TopPageStepsProps = {
  page: number;
  hrefFor: (page: number) => string;
  onPick: (page: number) => void;
};

/**
 * Previous and Next under the list (spec 0025): page 1 has Next only, pages 2
 * to 9 have both side by side, page 10 has Previous only. Each takes its own
 * half, Previous on the left and Next on the right, also when it is alone, and
 * shows its direction over the rank range it leads to.
 */
export function TopPageSteps({ page, hrefFor, onPick }: TopPageStepsProps) {
  const t = useTranslations("top1000.pages");
  const steps = [
    { to: page - 1, kind: "previous" as const },
    { to: page + 1, kind: "next" as const },
  ].filter((step) => step.to >= 1 && step.to <= TOP_PAGES);
  if (steps.length === 0) return null;

  return (
    <div className="grid w-full grid-cols-2 gap-3 md:mx-auto md:max-w-xl">
      {steps.map(({ to, kind }) => {
        const previous = kind === "previous";
        return (
          <Button
            key={kind}
            nativeButton={false}
            variant="secondary"
            render={
              <a
                href={hrefFor(to)}
                rel={previous ? "prev" : "next"}
                onClick={(event) => {
                  if (!isPlainClick(event)) return;
                  event.preventDefault();
                  onPick(to);
                }}
              />
            }
            className={cn(
              "h-auto min-h-14 w-full gap-1.5 rounded-xl px-3 py-2",
              // Next keeps the right half even when it is alone (page 1).
              previous
                ? "col-start-1 justify-start"
                : "col-start-2 justify-end",
            )}
          >
            {previous ? <ArrowLeft aria-hidden className="size-4.5" /> : null}
            <span
              className={cn(
                "flex min-w-0 flex-col leading-tight",
                previous ? "items-start text-left" : "items-end text-right",
              )}
            >
              <span className="text-xs text-muted-foreground">{t(kind)}</span>
              <span className="text-sm font-semibold whitespace-nowrap tabular-nums">
                {t("heading", { range: topPageRange(to) })}
              </span>
            </span>
            {previous ? null : <ArrowRight aria-hidden className="size-4.5" />}
          </Button>
        );
      })}
    </div>
  );
}

/** The chips' place while the page number is not known yet. */
export function TopPagePickerSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-2">
      <Skeleton className="h-4 w-28" />
      <div className={gridClass}>
        {PAGES.map((value) => (
          <Skeleton key={value} className="h-13 rounded-xl" />
        ))}
      </div>
    </div>
  );
}
