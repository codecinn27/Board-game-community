"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { Slider as SliderPrimitive } from "@base-ui/react/slider";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, type RefObject, useId, useRef, useState } from "react";
import {
  DialogOverlay,
  DialogPortal,
  DialogTitle,
} from "@/components/ui/dialog";
import { toggleOwner } from "@/lib/games/owner-filter";
import {
  CATEGORY_GROUPS,
  TIME_MAX,
  TIME_STEP,
  playerRange,
  timeRange,
  toggleValue,
  type FilterChoices,
  type FilterOwner,
  type Picks,
} from "@/lib/games/shelf-filter";
import { cn } from "@/lib/utils";
import { focusRing, toggleChip } from "./filter-styles";
import { OwnerFilter } from "./owner-filter";
import { playersLabel, timeLabel } from "./range-label";

type FilterPanelProps = {
  open: boolean;
  /** The button, the dimmed area, and Escape all end here. */
  onClose: () => void;
  picks: Picks;
  onChange: (picks: Picks) => void;
  owners: FilterOwner[];
  choices: FilterChoices;
  /** The right end of the players slider. */
  playersLimit: number;
  /** How many games match right now. */
  matched: number;
  /** Where focus goes when the panel closes. */
  returnFocus: RefObject<HTMLElement | null>;
};

/**
 * The filters panel (spec 0021, AC-3): a bottom sheet on phones and a side
 * panel from `md`. Every pick applies at once, and the button only closes.
 */
export function FilterPanel({
  open,
  onClose,
  picks,
  onChange,
  owners,
  choices,
  playersLimit,
  matched,
  returnFocus,
}: FilterPanelProps) {
  const t = useTranslations("shelf.filter");
  const [ownersOpen, setOwnersOpen] = useState(false);
  const popup = useRef<HTMLDivElement>(null);
  // Back can close the panel without passing through it.
  if (!open && ownersOpen) setOwnersOpen(false);

  // A shared link can ask for more players than any game on the shelf.
  const playersEnd = Math.max(playersLimit, picks.players?.[1] ?? 0, 2);
  const players = picks.players ?? [1, playersEnd];
  const playersText = playersLabel(t, picks.players);
  const time = picks.time ?? [0, TIME_MAX];
  const timeText = timeLabel(t, picks.time);

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(next, details) => {
        if (next) return;
        // Escape with the owner list open closes only the list (AC-18).
        if (details.reason === "escape-key" && ownersOpen) {
          details.cancel();
          setOwnersOpen(false);
          return;
        }
        onClose();
      }}
    >
      <DialogPortal>
        <DialogOverlay className="bg-foreground/50" />
        <DialogPrimitive.Popup
          ref={popup}
          // The panel itself, so no keyboard pops up on a phone.
          initialFocus={popup}
          finalFocus={returnFocus}
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] flex-col rounded-t-[28px] bg-card text-card-foreground outline-none data-ending-style:translate-y-full data-starting-style:translate-y-full motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out md:inset-y-0 md:left-auto md:max-h-none md:w-105 md:rounded-t-none md:rounded-l-[28px] md:data-ending-style:translate-x-full md:data-ending-style:translate-y-0 md:data-starting-style:translate-x-full md:data-starting-style:translate-y-0"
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
            <Group label={t("owner")}>
              <OwnerFilter
                owners={owners}
                selected={picks.owners}
                open={ownersOpen}
                onOpenChange={setOwnersOpen}
                onToggle={(memberId) => {
                  const next = toggleOwner(picks.owners, memberId);
                  // In the list's order, not the order picked.
                  onChange({
                    ...picks,
                    owners: owners
                      .map((o) => o.memberId)
                      .filter((id) => next.includes(id)),
                  });
                }}
              />
            </Group>

            <SliderGroup
              label={t("players")}
              valueText={playersText}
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
                onChange({
                  ...picks,
                  players: playerRange(from, to, playersEnd),
                })
              }
            />

            <SliderGroup
              label={t("duration")}
              valueText={timeText}
              scale={[t("scaleStart"), t("scaleEnd")]}
              value={[...time]}
              min={0}
              max={TIME_MAX}
              step={TIME_STEP}
              thumbLabel={(index) => t(index === 0 ? "shortest" : "longest")}
              thumbText={(minutes) => t("timeExact", { count: minutes })}
              onChange={([from = 0, to = TIME_MAX]) =>
                onChange({ ...picks, time: timeRange(from, to) })
              }
            />

            {CATEGORY_GROUPS.map((group) =>
              choices[group].length === 0 ? null : (
                <Group key={group} label={t(group)}>
                  <div className="flex flex-wrap gap-2">
                    {choices[group].map((choice) => (
                      <button
                        key={choice.slug}
                        type="button"
                        aria-pressed={picks[group].includes(choice.slug)}
                        onClick={() =>
                          onChange({
                            ...picks,
                            [group]: toggleValue(
                              picks[group],
                              choice.slug,
                              choices[group].map((c) => c.slug),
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
              ),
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
              {t("show", { count: matched })}
            </button>
          </div>
        </DialogPrimitive.Popup>
      </DialogPortal>
    </DialogPrimitive.Root>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-2">
      <p id={id} className="text-[13px] font-semibold text-muted-foreground">
        {label}
      </p>
      {children}
    </div>
  );
}

type SliderGroupProps = {
  label: string;
  /** What is picked, in words, beside the label. */
  valueText: string;
  /** The words under the two ends. */
  scale: [string, string];
  /** The two ends picked. */
  value: number[];
  min: number;
  max: number;
  step: number;
  thumbLabel: (index: number) => string;
  thumbText: (value: number) => string;
  onChange: (value: number[]) => void;
};

/** A two thumb slider with 44px thumbs (spec 0021, AC-5, AC-6, AC-18). */
function SliderGroup({
  label,
  valueText,
  scale,
  value,
  min,
  max,
  step,
  thumbLabel,
  thumbText,
  onChange,
}: SliderGroupProps) {
  const id = useId();

  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-3">
        <p id={id} className="text-[13px] font-semibold text-muted-foreground">
          {label}
        </p>
        <span className="text-[15px] font-semibold tabular-nums">
          {valueText}
        </span>
      </div>
      <SliderPrimitive.Root
        value={value}
        onValueChange={(next) => onChange([...(next as number[])])}
        min={min}
        max={max}
        step={step}
        thumbAlignment="edge"
        thumbCollisionBehavior="none"
      >
        <SliderPrimitive.Control className="flex h-11 w-full touch-none items-center select-none">
          <SliderPrimitive.Track className="h-1.5 w-full rounded-full bg-border">
            <SliderPrimitive.Indicator className="rounded-full bg-primary" />
            {value.map((_, index) => (
              <SliderPrimitive.Thumb
                key={index}
                index={index}
                getAriaLabel={() => thumbLabel(index)}
                getAriaValueText={(_formatted, current) => thumbText(current)}
                // 44px to touch, with a 28px dot to look at.
                className="flex size-11 items-center justify-center rounded-full outline-none before:size-7 before:rounded-full before:border-3 before:border-primary before:bg-card before:shadow-md has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
              />
            ))}
          </SliderPrimitive.Track>
        </SliderPrimitive.Control>
      </SliderPrimitive.Root>
      <div
        aria-hidden
        className="flex justify-between text-xs text-muted-foreground"
      >
        <span>{scale[0]}</span>
        <span>{scale[1]}</span>
      </div>
    </div>
  );
}
