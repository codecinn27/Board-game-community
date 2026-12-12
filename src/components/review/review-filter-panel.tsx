"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { type RefObject, useRef } from "react";
import { Group, SliderGroup } from "@/components/shelf/filter-panel";
import {
  filterSheet,
  focusRing,
  toggleChip,
} from "@/components/shelf/filter-styles";
import { playersLabel } from "@/components/shelf/range-label";
import {
  DialogOverlay,
  DialogPortal,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  REVIEW_PLAYERS_END,
  type ReviewPicks,
} from "@/lib/games/review-filter";
import {
  playerRange,
  toggleValue,
  type FilterChoice,
} from "@/lib/games/shelf-filter";
import { cn } from "@/lib/utils";

type ReviewFilterPanelProps = {
  open: boolean;
  /** The button, the close button, the dimmed area, and Escape all end here. */
  onClose: () => void;
  /** The picks being made; they apply when the panel closes. */
  draft: ReviewPicks;
  onDraftChange: (draft: ReviewPicks) => void;
  mechanics: FilterChoice[];
  /** Where focus goes when the panel closes. */
  returnFocus: RefObject<HTMLElement | null>;
};

/**
 * The Review filters panel (spec 0013, AC-41): the shelf's sheet with only
 * players and mechanics. Each pick is a draft; closing the panel applies them
 * in one read, because the list is filtered on the server.
 */
export function ReviewFilterPanel({
  open,
  onClose,
  draft,
  onDraftChange,
  mechanics,
  returnFocus,
}: ReviewFilterPanelProps) {
  const t = useTranslations("shelf.filter");
  const tReview = useTranslations("review.filter");
  const popup = useRef<HTMLDivElement>(null);

  // A shared link can ask for more players than the slider shows.
  const playersEnd = Math.max(REVIEW_PLAYERS_END, draft.players?.[1] ?? 0);
  const players = draft.players ?? [1, playersEnd];
  const order = mechanics.map((choice) => choice.slug);

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogPortal>
        <DialogOverlay className="bg-foreground/50" />
        <DialogPrimitive.Popup
          ref={popup}
          // The panel itself, so no keyboard pops up on a phone.
          initialFocus={popup}
          finalFocus={returnFocus}
          className={filterSheet}
        >
          <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-2">
            <DialogTitle className="text-lg font-semibold">
              {t("title")}
            </DialogTitle>
            <button
              type="button"
              aria-label={t("close")}
              onClick={onClose}
              className={cn(
                "-mr-2 flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted",
                focusRing,
              )}
            >
              <X aria-hidden className="size-5" />
            </button>
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-5 py-2">
            <SliderGroup
              label={t("players")}
              valueText={playersLabel(t, draft.players)}
              scale={["1", String(playersEnd)]}
              value={[...players]}
              min={1}
              max={playersEnd}
              step={1}
              thumbLabel={(index) =>
                t(index === 0 ? "fewestPlayers" : "mostPlayers")
              }
              thumbText={(count) => t("playersValue", { count })}
              onChange={([from = 1, to = playersEnd]) =>
                onDraftChange({
                  ...draft,
                  players: playerRange(from, to, playersEnd),
                })
              }
            />

            {mechanics.length === 0 ? null : (
              <Group label={t("mechanics")}>
                <div className="flex flex-wrap gap-2">
                  {mechanics.map((choice) => (
                    <button
                      key={choice.slug}
                      type="button"
                      aria-pressed={draft.mechanics.includes(choice.slug)}
                      onClick={() =>
                        onDraftChange({
                          ...draft,
                          mechanics: toggleValue(
                            draft.mechanics,
                            choice.slug,
                            order,
                          ),
                        })
                      }
                      className={cn(toggleChip, focusRing)}
                    >
                      {choice.label}
                    </button>
                  ))}
                </div>
              </Group>
            )}
          </div>

          <div className="px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={onClose}
              className={cn(
                "min-h-12 w-full rounded-xl bg-primary px-5 font-semibold text-primary-foreground",
                focusRing,
              )}
            >
              {tReview("apply")}
            </button>
          </div>
        </DialogPrimitive.Popup>
      </DialogPortal>
    </DialogPrimitive.Root>
  );
}
