"use client";

import { Search, SearchX, SlidersHorizontal, X } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  type ReactNode,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { focusRing, pickChip } from "@/components/shelf/filter-styles";
import { playersLabel } from "@/components/shelf/range-label";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { useRouter } from "@/i18n/navigation";
import {
  EMPTY_REVIEW_PICKS,
  isReviewFiltering,
  reviewHref,
  reviewPickCount,
  type ReviewPicks,
} from "@/lib/games/review-filter";
import { type ReviewTab } from "@/lib/games/review-params";
import { capQuery, type FilterChoice } from "@/lib/games/shelf-filter";
import { cn } from "@/lib/utils";
import { ReviewFilterPanel } from "./review-filter-panel";

const TYPING_DELAY_MS = 300;

type ReviewFiltersProps = {
  tab: ReviewTab;
  /** Read from the address on the server; the list below already obeys them. */
  picks: ReviewPicks;
  mechanics: FilterChoice[];
  /** How many games on this tab match (every game when nothing is picked). */
  total: number;
  /** The rows and Show more, rendered on the server. */
  children: ReactNode;
};

type Chip = { key: string; label: string; without: ReviewPicks };

/**
 * Search and filters on the Review page (spec 0013, AC-39 to AC-45), shaped
 * like the shelf's. The address is the truth: every change replaces it and the
 * server reads the whole tab again, so games past Show more are found too.
 */
export function ReviewFilters({
  tab,
  picks,
  mechanics,
  total,
  children,
}: ReviewFiltersProps) {
  const t = useTranslations("shelf.filter");
  const tReview = useTranslations("review.filter");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const filtersButton = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // The box shows what is typed; the address catches up after a pause.
  const [q, setQ] = useState(picks.q);
  const [requested, setRequested] = useState(picks.q);
  const [seen, setSeen] = useState(picks.q);
  if (picks.q !== seen) {
    setSeen(picks.q);
    // Our own search coming back is ignored, so typing is never overwritten;
    // any other change of address (a link, Clear all) wins.
    if (picks.q !== requested) {
      setQ(picks.q);
      setRequested(picks.q);
    }
  }

  const [panelOpen, setPanelOpen] = useState(false);
  const [draft, setDraft] = useState(picks);

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );

  function cancelTyping() {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }

  function go(next: ReviewPicks) {
    cancelTyping();
    setRequested(next.q);
    startTransition(() => {
      router.replace(reviewHref(tab, next), { scroll: false });
    });
  }

  function search(text: string) {
    if (text === picks.q) {
      cancelTyping();
      return;
    }
    go({ ...picks, q: text });
  }

  function type(text: string) {
    const next = capQuery(text);
    setQ(next);
    cancelTyping();
    timer.current = setTimeout(() => search(next), TYPING_DELAY_MS);
  }

  function openPanel() {
    setDraft({ ...picks, q });
    setPanelOpen(true);
  }

  function closePanel() {
    setPanelOpen(false);
    const changed =
      draft.players?.join("-") !== picks.players?.join("-") ||
      draft.mechanics.join(",") !== picks.mechanics.join(",") ||
      q !== picks.q;
    if (changed) go({ ...draft, q });
  }

  /** The pressed button goes away, so focus moves somewhere that stays. */
  function drop(next: ReviewPicks) {
    setQ(next.q);
    go(next);
    filtersButton.current?.focus();
  }

  const filtering = isReviewFiltering(picks);
  const picked = reviewPickCount(picks);

  const chips: Chip[] = [
    ...(picks.players === null
      ? []
      : [
          {
            key: "players",
            label: playersLabel(t, picks.players),
            without: { ...picks, players: null },
          },
        ]),
    ...mechanics
      .filter((choice) => picks.mechanics.includes(choice.slug))
      .map((choice) => ({
        key: `mechanic-${choice.slug}`,
        label: choice.label,
        without: {
          ...picks,
          mechanics: picks.mechanics.filter((slug) => slug !== choice.slug),
        },
      })),
  ];

  return (
    <div className="flex w-full flex-col gap-3.5">
      <form
        role="search"
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          search(q);
        }}
      >
        <div className="relative min-w-0 flex-1">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="search"
            aria-label={tReview("search")}
            placeholder={tReview("search")}
            value={q}
            onChange={(event) => type(event.target.value)}
            onBlur={() => {
              if (timer.current !== null) search(q);
            }}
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
          {picked === 0 ? t("button") : t("buttonCount", { count: picked })}
        </button>
      </form>

      {chips.length > 0 || filtering ? (
        <div className="flex flex-wrap items-center gap-2">
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              aria-label={t("remove", { label: chip.label })}
              onClick={() => drop(chip.without)}
              className={cn(pickChip, focusRing)}
            >
              {chip.label}
              <X aria-hidden className="size-4" />
            </button>
          ))}
          <button
            type="button"
            onClick={() => drop(EMPTY_REVIEW_PICKS)}
            className={cn(
              "inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-medium text-primary underline",
              focusRing,
            )}
          >
            {t("clearAll")}
          </button>
        </div>
      ) : null}

      <p role="status" className="text-sm text-muted-foreground md:text-[15px]">
        {filtering ? tReview("matches", { count: total }) : null}
      </p>

      <div
        aria-busy={pending}
        className={cn(
          "flex flex-col gap-6 motion-safe:transition-opacity",
          pending && "opacity-60",
        )}
      >
        {filtering && total === 0 ? (
          <Empty className="w-full flex-none py-10">
            <EmptyHeader>
              <EmptyMedia variant="icon" className="size-18 rounded-full">
                <SearchX aria-hidden className="size-8" />
              </EmptyMedia>
              <EmptyTitle className="text-lg">{t("emptyTitle")}</EmptyTitle>
              <EmptyDescription>{tReview("emptyBody")}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <button
                type="button"
                onClick={() => drop(EMPTY_REVIEW_PICKS)}
                className={cn(
                  "min-h-11 rounded-xl bg-primary px-5 font-semibold text-primary-foreground",
                  focusRing,
                )}
              >
                {t("clearAll")}
              </button>
            </EmptyContent>
          </Empty>
        ) : (
          children
        )}
      </div>

      <ReviewFilterPanel
        open={panelOpen}
        onClose={closePanel}
        draft={draft}
        onDraftChange={setDraft}
        mechanics={mechanics}
        returnFocus={filtersButton}
      />
    </div>
  );
}
