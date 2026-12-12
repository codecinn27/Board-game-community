"use client";

import { Check, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { rankOwners } from "@/lib/games/owner-filter";
import { type FilterOwner } from "@/lib/games/shelf-filter";
import { cn } from "@/lib/utils";
import { chosenChip, focusRing } from "./filter-styles";

type OwnerFilterProps = {
  /** Members who own at least one game, A to Z. */
  owners: FilterOwner[];
  selected: string[];
  onToggle: (memberId: string) => void;
  /** The list is open. The panel holds this, so Escape can close only the list. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * The filters panel's owner box (spec 0021, AC-4): type to narrow, pick
 * several, and each pick is a removable chip. The list is drawn in the flow.
 */
export function OwnerFilter({
  owners,
  selected,
  onToggle,
  open,
  onOpenChange,
}: OwnerFilterProps) {
  const t = useTranslations("shelf.filter");
  const [query, setQuery] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const listId = useId();

  // On click, not pointerdown: closing moves what is below the list, which
  // would take the target out from under the pointer.
  const onDocumentClick = useEffectEvent((event: MouseEvent) => {
    const target = event.target;
    if (target instanceof Node && root.current?.contains(target)) return;
    onOpenChange(false);
  });

  useEffect(() => {
    if (!open) return;
    const listener = (event: MouseEvent) => onDocumentClick(event);
    document.addEventListener("click", listener);
    return () => document.removeEventListener("click", listener);
  }, [open]);

  const ranked = rankOwners(owners, query);
  const chosen = owners.filter((o) => selected.includes(o.memberId));

  return (
    <div ref={root} className="flex flex-col gap-2">
      {chosen.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {chosen.map((owner) => (
            <button
              key={owner.memberId}
              type="button"
              aria-label={t("remove", { label: owner.name })}
              onClick={() => onToggle(owner.memberId)}
              className={cn(chosenChip, focusRing)}
            >
              {owner.name}
              <X aria-hidden className="size-4" />
            </button>
          ))}
        </div>
      ) : null}

      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <input
          type="search"
          role="combobox"
          aria-label={t("ownerSearch")}
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          placeholder={t("ownerSearch")}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            onOpenChange(true);
          }}
          onFocus={() => onOpenChange(true)}
          onClick={() => onOpenChange(true)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") onOpenChange(true);
          }}
          className={cn(
            "min-h-12 w-full rounded-xl border border-input bg-background pr-3 pl-9 text-base",
            focusRing,
          )}
        />
      </div>

      {open ? (
        <ul
          id={listId}
          role="listbox"
          aria-multiselectable
          aria-label={t("owner")}
          className="flex max-h-60 flex-col overflow-y-auto rounded-xl border border-border p-1"
        >
          {ranked.length === 0 ? (
            <li className="px-3 py-3 text-sm text-muted-foreground">
              {t("ownerEmpty")}
            </li>
          ) : (
            ranked.map((owner) => {
              const isOn = selected.includes(owner.memberId);
              return (
                <li
                  key={owner.memberId}
                  role="option"
                  aria-selected={isOn}
                  tabIndex={0}
                  onClick={() => onToggle(owner.memberId)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onToggle(owner.memberId);
                    }
                  }}
                  className={cn(
                    "flex min-h-11 shrink-0 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset",
                    isOn && "font-semibold",
                  )}
                >
                  <span className="flex min-w-0 flex-1 flex-col py-1">
                    <span className="truncate">{owner.name}</span>
                    {owner.location ? (
                      <span className="truncate text-[13px] font-normal text-muted-foreground">
                        {owner.location}
                      </span>
                    ) : null}
                  </span>
                  <span className="text-[13px] font-normal text-muted-foreground">
                    {t("ownerGames", { count: owner.gameCount })}
                  </span>
                  <Check
                    aria-hidden
                    className={cn("size-4 text-primary", !isOn && "invisible")}
                  />
                </li>
              );
            })
          )}
        </ul>
      ) : null}
    </div>
  );
}
