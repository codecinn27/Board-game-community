"use client";

import { Search, SearchX, SlidersHorizontal, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useRef } from "react";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  capQuery,
  CATEGORY_GROUPS,
  EMPTY_PICKS,
  isDefault,
  isFiltering,
  isOwnedOnly,
  knownValues,
  matchingIds,
  maxPlayers,
  ownedCount,
  pickCount,
  withOwners,
  type FilterChoices,
  type FilterOwner,
  type Picks,
  type SearchRecord,
} from "@/lib/games/shelf-filter";
import { type ShelfLayout } from "@/lib/games/shelf-layout";
import { cn } from "@/lib/utils";
import { FilterPanel } from "./filter-panel";
import { focusRing, pickChip } from "./filter-styles";
import { ShelfLayoutGrid, type ShelfLayoutLabels } from "./shelf-layout-grid";
import { playersLabel, timeLabel } from "./range-label";
import { useShelfPicks } from "./use-shelf-picks";

type ShelfFiltersProps = {
  /** Every card, rendered on the server, A to Z. */
  items: { id: number; card: ReactNode }[];
  records: SearchRecord[];
  owners: FilterOwner[];
  choices: FilterChoices;
  /** Read from the address on the server, so the first HTML is filtered. */
  initialPicks: Picks;
  layout: ShelfLayout;
  layoutLabels: ShelfLayoutLabels;
};

type Chip = { key: string; label: string; without: Picks };

const primaryButton =
  "min-h-11 rounded-xl bg-primary px-5 font-semibold text-primary-foreground";
const secondaryButton =
  "min-h-11 rounded-xl border border-input bg-card px-5 font-semibold";

/**
 * Search, filters, and the games (spec 0021). Filtering happens here, in the
 * browser; cards are hidden, never removed, so covers are drawn once.
 */
export function ShelfFilters({
  items,
  records,
  owners,
  choices,
  initialPicks,
  layout,
  layoutLabels,
}: ShelfFiltersProps) {
  const t = useTranslations("shelf");
  const tFilter = useTranslations("shelf.filter");
  const { picks, update, flush, panelOpen, openPanel, closePanel } =
    useShelfPicks(initialPicks, knownValues(owners, choices));
  const filtersButton = useRef<HTMLButtonElement>(null);

  const matched = matchingIds(records, picks);
  const filtering = isFiltering(picks);
  const picked = pickCount(picks);
  const ownedOnly = isOwnedOnly(picks);
  const atDefault = isDefault(picks);
  // Nothing owned matches, but an unowned game would (AC-23).
  const offerAll =
    matched.size === 0 &&
    ownedOnly &&
    matchingIds(records, { ...picks, allGames: true }).size > 0;

  // In the order the panel shows them: owners, players, duration, categories.
  const chips: Chip[] = [
    ...(ownedOnly
      ? [
          {
            key: "owners-all",
            label: tFilter("allOwners"),
            without: { ...picks, allGames: true },
          },
        ]
      : []),
    ...owners
      .filter((o) => picks.owners.includes(o.memberId))
      .map((o) => ({
        key: `owner-${o.memberId}`,
        label: o.name,
        without: withOwners(
          picks,
          picks.owners.filter((id) => id !== o.memberId),
        ),
      })),
    ...(picks.players === null
      ? []
      : [
          {
            key: "players",
            label: playersLabel(tFilter, picks.players),
            without: { ...picks, players: null },
          },
        ]),
    ...(picks.time === null
      ? []
      : [
          {
            key: "time",
            label: timeLabel(tFilter, picks.time),
            without: { ...picks, time: null },
          },
        ]),
    ...CATEGORY_GROUPS.flatMap((group) =>
      choices[group]
        .filter((c) => picks[group].includes(c.slug))
        .map((c) => ({
          key: `${group}-${c.slug}`,
          label: c.label,
          without: {
            ...picks,
            [group]: picks[group].filter((slug) => slug !== c.slug),
          },
        })),
    ),
  ];

  /** The pressed button goes away, so focus moves somewhere that stays. */
  function drop(next: Picks) {
    update(next);
    filtersButton.current?.focus();
  }

  return (
    <div className="flex w-full flex-col gap-3.5">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="search"
            aria-label={t("filter.search")}
            placeholder={t("filter.search")}
            value={picks.q}
            onChange={(event) =>
              update(
                { ...picks, q: capQuery(event.target.value) },
                { typing: true },
              )
            }
            onBlur={flush}
            className={cn(
              "min-h-12 w-full rounded-xl border border-input bg-card pr-3 pl-11 text-base",
              focusRing,
            )}
          />
        </div>
        <button
          ref={filtersButton}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={panelOpen}
          onClick={openPanel}
          className={cn(
            "inline-flex min-h-12 shrink-0 items-center gap-2 rounded-xl border border-input bg-card px-4 font-semibold tabular-nums",
            focusRing,
          )}
        >
          <SlidersHorizontal aria-hidden className="size-5" />
          {picked === 0
            ? t("filter.button")
            : t("filter.buttonCount", { count: picked })}
        </button>
      </div>

      {chips.length > 0 || !atDefault ? (
        <div className="flex flex-wrap items-center gap-2">
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              aria-label={t("filter.remove", { label: chip.label })}
              onClick={() => drop(chip.without)}
              className={cn(pickChip, focusRing)}
            >
              {chip.label}
              <X aria-hidden className="size-4" />
            </button>
          ))}
          {atDefault ? null : (
            <button
              type="button"
              onClick={() => drop(EMPTY_PICKS)}
              className={cn(
                "inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-medium text-primary underline",
                focusRing,
              )}
            >
              {t("filter.clearAll")}
            </button>
          )}
        </div>
      ) : null}

      <p role="status" className="text-sm text-muted-foreground md:text-[15px]">
        {filtering
          ? t("filter.countOf", { shown: matched.size, total: records.length })
          : t("count", { count: records.length })}
      </p>

      <ShelfLayoutGrid initialLayout={layout} labels={layoutLabels}>
        {items.map((item) => (
          <li key={item.id} hidden={!matched.has(item.id)}>
            {item.card}
          </li>
        ))}
      </ShelfLayoutGrid>

      {matched.size === 0 ? (
        <Empty className="w-full flex-none py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon" className="size-18 rounded-full">
              <SearchX aria-hidden className="size-8" />
            </EmptyMedia>
            <EmptyTitle className="text-lg">
              {offerAll
                ? t("filter.emptyUnownedTitle")
                : t("filter.emptyTitle")}
            </EmptyTitle>
            <EmptyDescription>
              {offerAll ? t("filter.emptyUnownedBody") : t("filter.emptyBody")}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent className="flex-row flex-wrap justify-center">
            {offerAll ? (
              <button
                type="button"
                // Keeps the search text and every other pick (AC-23).
                onClick={() => drop({ ...picks, allGames: true })}
                className={cn(primaryButton, focusRing)}
              >
                {t("filter.searchAll")}
              </button>
            ) : null}
            {atDefault ? null : (
              <button
                type="button"
                onClick={() => drop(EMPTY_PICKS)}
                className={cn(
                  offerAll ? secondaryButton : primaryButton,
                  focusRing,
                )}
              >
                {t("filter.clearAll")}
              </button>
            )}
          </EmptyContent>
        </Empty>
      ) : null}

      <FilterPanel
        open={panelOpen}
        onClose={closePanel}
        picks={picks}
        onChange={update}
        owners={owners}
        choices={choices}
        playersLimit={maxPlayers(records)}
        ownedCount={ownedCount(records)}
        matched={matched.size}
        returnFocus={filtersButton}
      />
    </div>
  );
}
