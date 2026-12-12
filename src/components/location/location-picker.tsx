"use client";

import { Check, ChevronDown, MapPin, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  type KeyboardEvent,
  useEffect,
  useEffectEvent,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { type Look } from "@/components/auth/form-parts";
import { FieldDescription, FieldError } from "@/components/ui/field";
import {
  buildOptions,
  filterOptions,
  findOption,
  type LocationOption,
  type OptionGroup,
} from "@/lib/location/search";
import { type FieldCode } from "@/lib/auth/validation";
import { MALAYSIA, type StateKey } from "@/lib/location/states";
import { cn } from "@/lib/utils";

type LocationPickerProps = {
  /** `scene` is the auth scene field; `plain` is the site field on `/me`. */
  look?: Look;
  defaultCountry?: string | null | undefined;
  defaultState?: string | null | undefined;
  /** A field error code from the action (key under `auth.fieldErrors`). */
  error?: FieldCode | undefined;
};

function optionDomId(id: string, option: LocationOption): string {
  return `${id}-opt-${option.id.replace(":", "-")}`;
}

const MALAYSIA_GROUPS: OptionGroup[] = ["states", "territories"];
const GROUP_KEY = {
  states: "groupStates",
  territories: "groupTerritories",
} as const;

/**
 * The location picker (spec 0019, AC-2): a tick "I live in Malaysia" (ticked
 * to start) over a button. Ticked, the button opens a short list of the 13
 * states and 3 federal territories. Unticked, it opens a country search with
 * Malaysia left out. It posts `locationCountry` and `locationState`. Keyboard:
 * arrows move, Enter picks, Escape closes.
 */
export function LocationPicker({
  look = "scene",
  defaultCountry,
  defaultState,
  error,
}: LocationPickerProps) {
  const t = useTranslations("location.picker");
  const tStates = useTranslations("location.states");
  const tErrors = useTranslations("auth.fieldErrors");
  const locale = useLocale();
  const scene = look === "scene";

  const options = useMemo(
    () => buildOptions(locale, (key: StateKey) => tStates(key)),
    [locale, tStates],
  );
  const [chosen, setChosen] = useState<LocationOption | undefined>(() =>
    findOption(options, defaultCountry ?? null, defaultState ?? null),
  );
  const [inMalaysia, setInMalaysia] = useState(
    defaultCountry ? defaultCountry === MALAYSIA : true,
  );
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  const labelId = `${id}-label`;
  const valueId = `${id}-value`;
  const listId = `${id}-list`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;

  // Ticked: the 16 Malaysian places, no search. Unticked: countries, searched.
  const shown = inMalaysia
    ? options.filter((option) => option.group !== "countries")
    : filterOptions(
        options.filter((option) => option.group === "countries"),
        query,
      );
  const activeOption = shown[Math.min(active, shown.length - 1)];

  // Ticked: two headed groups. Unticked: one plain run of countries.
  const sections: {
    group: "states" | "territories" | null;
    rows: LocationOption[];
  }[] = inMalaysia
    ? MALAYSIA_GROUPS.map((group) => ({
        group: group as "states" | "territories",
        rows: shown.filter((option) => option.group === group),
      }))
    : [{ group: null, rows: shown }];

  const close = (returnFocus: boolean) => {
    setOpen(false);
    setQuery("");
    if (returnFocus) trigger.current?.focus();
  };
  const pick = (option: LocationOption) => {
    setChosen(option);
    close(true);
  };

  // Focus the search box (or the list, when there is none) as it opens.
  useEffect(() => {
    if (open) (search.current ?? list.current)?.focus();
  }, [open]);

  const toggleMalaysia = (checked: boolean) => {
    setInMalaysia(checked);
    // A state never goes with another country, so the pick starts over.
    setChosen(undefined);
    setOpen(false);
    setQuery("");
    setActive(0);
  };

  // Keep the highlighted row in view while arrowing through a long list.
  useEffect(() => {
    if (!open || !activeOption) return;
    document
      .getElementById(optionDomId(id, activeOption))
      ?.scrollIntoView({ block: "nearest" });
  }, [open, activeOption, id]);

  const onDocumentClick = useEffectEvent((event: MouseEvent) => {
    const target = event.target;
    if (target instanceof Node && root.current?.contains(target)) return;
    close(false);
  });
  useEffect(() => {
    if (!open) return;
    const listener = (event: MouseEvent) => onDocumentClick(event);
    document.addEventListener("click", listener);
    return () => document.removeEventListener("click", listener);
  }, [open]);

  const onListKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => Math.min(index + 1, shown.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (activeOption) pick(activeOption);
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    }
  };

  const describedBy = error ? errorId : hintId;
  const placeholder = inMalaysia
    ? t("placeholderState")
    : t("placeholderCountry");

  return (
    <div ref={root} className="relative flex flex-col gap-2">
      <span
        id={labelId}
        className={cn(
          scene
            ? "sr-only"
            : "text-sm leading-snug font-medium text-foreground",
        )}
      >
        {t("label")}
      </span>

      <label
        className={cn(
          "flex min-h-11 cursor-pointer items-center gap-2.5 text-base font-semibold",
          scene ? "px-1 text-auth-ink" : "text-foreground",
        )}
      >
        <input
          type="checkbox"
          checked={inMalaysia}
          onChange={(event) => toggleMalaysia(event.target.checked)}
          className="size-6 cursor-pointer accent-primary"
        />
        {t("inMalaysia")}
      </label>

      <button
        ref={trigger}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-labelledby={`${labelId} ${valueId}`}
        data-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        onClick={() => {
          setActive(0);
          setOpen((on) => !on);
          setQuery("");
        }}
        className={cn(
          "flex w-full items-center gap-3 border text-left text-base outline-none",
          scene
            ? "h-13 rounded-xl border-auth-field-line bg-auth-field px-4 text-auth-ink focus-visible:ring-3 focus-visible:ring-auth-ring data-invalid:border-2 data-invalid:border-auth-danger"
            : "h-11 rounded-lg border-input bg-background px-3 text-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 data-invalid:border-destructive",
        )}
      >
        <MapPin
          aria-hidden
          className={cn(
            "size-5 shrink-0",
            scene ? "text-auth-icon" : "text-primary",
          )}
        />
        <span
          id={valueId}
          className={cn(
            "min-w-0 flex-1 truncate",
            !chosen &&
              (scene ? "text-auth-ink-muted" : "text-muted-foreground"),
          )}
        >
          {chosen ? chosen.label : placeholder}
        </span>
        <ChevronDown
          aria-hidden
          className={cn(
            "size-5 shrink-0 motion-safe:transition-transform",
            scene ? "text-auth-ink-muted" : "text-muted-foreground",
            open && "rotate-180",
          )}
        />
      </button>

      <input
        type="hidden"
        name="locationCountry"
        value={chosen?.country ?? ""}
      />
      <input type="hidden" name="locationState" value={chosen?.state ?? ""} />

      {open ? (
        <div
          className={cn(
            "absolute top-full right-0 left-0 z-30 mt-1.5 rounded-2xl border p-2 shadow-lg",
            scene
              ? "border-auth-field-line bg-auth-card"
              : "border-border bg-popover",
          )}
          // Keeps focus in the search box when a row or the scrollbar is pressed.
          onMouseDown={(event) => {
            if (event.target !== search.current) event.preventDefault();
          }}
        >
          {inMalaysia ? null : (
            <div className="relative">
              <Search
                aria-hidden
                className={cn(
                  "pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2",
                  scene ? "text-auth-ink-muted" : "text-muted-foreground",
                )}
              />
              <input
                ref={search}
                type="search"
                role="combobox"
                aria-label={t("searchCountry")}
                aria-expanded
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={
                  activeOption ? optionDomId(id, activeOption) : undefined
                }
                autoComplete="off"
                placeholder={t("searchCountry")}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActive(0);
                }}
                onKeyDown={onListKeyDown}
                className={cn(
                  "h-11 w-full rounded-lg border pr-3 pl-9 text-base outline-none",
                  scene
                    ? "border-auth-field-line bg-auth-field text-auth-ink placeholder:text-auth-ink-muted focus-visible:ring-3 focus-visible:ring-auth-ring"
                    : "border-input bg-background text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
                )}
              />
            </div>
          )}

          <div
            ref={list}
            id={listId}
            role="listbox"
            aria-label={inMalaysia ? t("listStates") : t("listCountries")}
            tabIndex={inMalaysia ? 0 : -1}
            aria-activedescendant={
              inMalaysia && activeOption
                ? optionDomId(id, activeOption)
                : undefined
            }
            onKeyDown={inMalaysia ? onListKeyDown : undefined}
            className="mt-1 max-h-60 overflow-y-auto overscroll-contain outline-none first:mt-0 md:max-h-80"
          >
            {sections.map(({ group, rows }) => {
              const headingId = `${id}-group-${group ?? "countries"}`;
              return (
                <div
                  key={group ?? "countries"}
                  role="group"
                  aria-labelledby={group ? headingId : undefined}
                  aria-label={group ? undefined : t("listCountries")}
                >
                  {group ? (
                    <div
                      id={headingId}
                      className={cn(
                        "px-2.5 pt-2.5 pb-1 text-xs font-bold tracking-wide uppercase",
                        scene ? "text-auth-ink-muted" : "text-muted-foreground",
                      )}
                    >
                      {t(GROUP_KEY[group])}
                    </div>
                  ) : null}
                  {rows.map((option) => {
                    const selected = option.id === chosen?.id;
                    const highlighted = option === activeOption;
                    return (
                      <div
                        key={option.id}
                        id={optionDomId(id, option)}
                        role="option"
                        aria-selected={selected}
                        onClick={() => pick(option)}
                        onMouseMove={() => {
                          const index = shown.indexOf(option);
                          if (index !== active) setActive(index);
                        }}
                        className={cn(
                          "flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 text-base",
                          scene ? "text-auth-ink" : "text-foreground",
                          highlighted && (scene ? "bg-auth-field" : "bg-muted"),
                          selected &&
                            (scene
                              ? "font-bold text-auth-link"
                              : "font-semibold text-primary"),
                        )}
                      >
                        <span className="min-w-0 truncate">{option.label}</span>
                        {selected ? (
                          <Check aria-hidden className="size-4 shrink-0" />
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              );
            })}
            {shown.length === 0 ? (
              <p
                role="status"
                className={cn(
                  "px-2.5 py-4 text-center text-sm",
                  scene ? "text-auth-ink-muted" : "text-muted-foreground",
                )}
              >
                {t("none", { query: query.trim() })}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      {error ? (
        <FieldError
          id={errorId}
          className={cn(scene && "px-1 text-auth-danger")}
        >
          {tErrors(error)}
        </FieldError>
      ) : (
        <FieldDescription
          id={hintId}
          className={cn(scene && "px-1 text-auth-ink-muted")}
        >
          {t(
            inMalaysia
              ? scene
                ? "hintStateMembers"
                : "hintState"
              : scene
                ? "hintCountryMembers"
                : "hintCountry",
          )}
        </FieldDescription>
      )}
    </div>
  );
}
