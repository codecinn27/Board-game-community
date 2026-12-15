"use client";

import { Loader2, Trophy } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { ShelfError } from "@/components/shelf/shelf-error";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import {
  layoutFromCookies,
  topLayoutCookie,
  type TopLayout,
} from "@/lib/games/top-1000-layout";
import {
  TOP_BLOCK_SIZE,
  TOP_MAX,
  TOP_RESTORE_MS,
  type TopGame,
} from "@/lib/games/top-1000-shared";
import {
  parseTopSave,
  serializeTopSave,
  topSaveKey,
  type TopSave,
} from "@/lib/games/top-1000-storage";
import { loadTopGames } from "./actions";
import { TopCard } from "./top-card";
import { TopLayoutPicker } from "./top-layout-picker";
import { TopRow } from "./top-row";

const SKELETONS = 8;
const SAVE_THROTTLE_MS = 250;

const listClass = "flex flex-col";
const gridClass =
  "grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-5 md:gap-x-4 xl:grid-cols-8";

type Status = "idle" | "loading" | "error";

const noSubscription = () => () => {};

/** The saved layout, or null on the server and until the browser has it (AC-5). */
function useCookieLayout(): TopLayout | null {
  return useSyncExternalStore(
    noSubscription,
    () => layoutFromCookies(document.cookie),
    () => null,
  );
}

// The last read, so a snapshot stays the same object until the save changes.
let lastRead: { raw: string | null; save: TopSave | null } | null = null;

/** The fresh saved list now, or null (AC-8). Browser only: it reads the clock. */
function readSavedList(locale: string): TopSave | null {
  let raw: string | null = null;
  try {
    raw = window.sessionStorage.getItem(topSaveKey(locale));
  } catch {
    // Private mode: nothing to restore.
  }
  const now = Date.now();
  const stale =
    lastRead?.save != null && now - lastRead.save.savedAt >= TOP_RESTORE_MS;
  if (lastRead === null || lastRead.raw !== raw || stale) {
    lastRead = { raw, save: parseTopSave(raw, now) };
  }
  return lastRead.save;
}

/**
 * The saved list: undefined on the server and until the browser has it, then
 * the save or null. The clock is read inside the snapshot, never in render, so
 * the page can prerender.
 */
function useSavedList(locale: string): TopSave | null | undefined {
  return useSyncExternalStore(
    noSubscription,
    () => readSavedList(locale),
    () => undefined,
  );
}

/**
 * The Top 1000 list (spec 0024, AC-4 to AC-10). It waits for the browser to
 * give the saved layout and the saved list, so the wrong view never flashes and
 * block 0 is fetched only when there is nothing to restore.
 */
export function TopGamesList() {
  const t = useTranslations("top1000");
  const locale = useLocale();
  const cookieLayout = useCookieLayout();
  const saved = useSavedList(locale);

  if (cookieLayout === null || saved === undefined) {
    return (
      <div className="flex w-full flex-col gap-4">
        <TopLayoutPicker layout={null} onPick={() => {}} />
        <TopSkeleton layout="list" label={t("loading")} />
      </div>
    );
  }
  return <LoadedList key={locale} cookieLayout={cookieLayout} saved={saved} />;
}

function TopSkeleton({ layout, label }: { layout: TopLayout; label: string }) {
  const isGrid = layout === "grid";
  return (
    <ul
      aria-busy="true"
      aria-label={label}
      className={isGrid ? gridClass : listClass}
    >
      {Array.from({ length: SKELETONS }, (_, i) =>
        isGrid ? (
          <li key={i} className="flex flex-col gap-1.5">
            <Skeleton className="aspect-square w-full rounded-xl" />
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-5 w-1/2" />
          </li>
        ) : (
          <li
            key={i}
            className="grid grid-cols-[3rem_4rem_minmax(0,1fr)] items-center gap-x-3 border-b py-2.5 md:grid-cols-[4rem_4.5rem_minmax(0,1fr)] md:gap-x-4"
          >
            <Skeleton className="ml-auto h-8 w-9" />
            <Skeleton className="aspect-square w-full rounded-lg" />
            <div className="flex flex-col gap-1.5">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          </li>
        ),
      )}
    </ul>
  );
}

/**
 * Blocks of 50 come from the `loadTopGames` Server Action: the first after
 * load, the next when the marker after the last row nears the screen or "Load
 * more" is pressed. One block is in flight at a time. The rows, layout, and
 * scroll place are saved per language in `sessionStorage`, so Back returns to
 * the same row.
 */
function LoadedList({
  cookieLayout,
  saved: savedAtMount,
}: {
  cookieLayout: TopLayout;
  saved: TopSave | null;
}) {
  const t = useTranslations("top1000");
  const locale = useLocale();
  // Frozen at mount: our own saves change what the store holds.
  const [saved] = useState(savedAtMount);

  const [games, setGames] = useState<TopGame[]>(saved?.games ?? []);
  const [hasMore, setHasMore] = useState(saved?.hasMore ?? true);
  const [nextOffset, setNextOffset] = useState(saved?.nextOffset ?? 0);
  const [status, setStatus] = useState<Status>(
    saved === null ? "loading" : "idle",
  );
  const [loadedOnce, setLoadedOnce] = useState(saved !== null);
  const [autoLoad, setAutoLoad] = useState(true);
  // A restored list scrolls to its place first; a fresh one is armed at once.
  const [armed, setArmed] = useState(saved === null);
  const [picked, setPicked] = useState<TopLayout | null>(null);
  const layout = picked ?? saved?.layout ?? cookieLayout;

  const inflight = useRef(false);
  const marker = useRef<HTMLDivElement>(null);
  const anchor = useRef<number | null>(null);
  const latest = useRef({ games, hasMore, nextOffset, layout });
  useEffect(() => {
    latest.current = { games, hasMore, nextOffset, layout };
  });

  const save = useCallback(() => {
    const {
      games: rows,
      hasMore: more,
      nextOffset: next,
      layout: view,
    } = latest.current;
    if (rows.length === 0) return;
    try {
      window.sessionStorage.setItem(
        topSaveKey(locale),
        serializeTopSave({
          savedAt: Date.now(),
          games: rows,
          hasMore: more,
          nextOffset: next,
          layout: view,
          scrollY: window.scrollY,
        }),
      );
    } catch {
      // Private mode or a full store: Back then starts at the first block.
    }
  }, [locale]);

  // Sets state only after the answer, so an effect may start it (block 0).
  const load = useCallback(
    async (offset: number) => {
      const result = await loadTopGames(locale, offset);
      inflight.current = false;
      if (!result.ok) {
        setStatus("error");
        setAutoLoad(false);
        return;
      }
      setGames((rows) => [...rows, ...result.block.games]);
      setHasMore(result.block.hasMore);
      setNextOffset(offset + TOP_BLOCK_SIZE);
      setLoadedOnce(true);
      setStatus("idle");
    },
    [locale],
  );

  const request = useCallback(
    (offset: number) => {
      if (inflight.current) return;
      inflight.current = true;
      setStatus("loading");
      void load(offset);
    },
    [load],
  );

  // Mount: fetch block 0 (the status already reads loading), or restore the
  // scroll place and only then arm the observer. The ref keeps Strict Mode to
  // one request.
  useEffect(() => {
    if (saved === null) {
      if (!inflight.current) {
        inflight.current = true;
        void load(0);
      }
      return;
    }
    const frame = requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        window.scrollTo(0, saved.scrollY);
        setArmed(true);
      }),
    );
    return () => cancelAnimationFrame(frame);
  }, [saved, load]);

  // Save after each block, while scrolling, on pagehide, and on unmount.
  useEffect(() => {
    if (games.length > 0) save();
  }, [games, layout, save]);
  useEffect(() => {
    let last = 0;
    function onScroll() {
      const now = Date.now();
      if (now - last < SAVE_THROTTLE_MS) return;
      last = now;
      save();
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", save);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", save);
      save();
    };
  }, [save]);

  // The next block, when the marker after the last real row nears the screen.
  const canAuto =
    armed && autoLoad && hasMore && status === "idle" && games.length > 0;
  useEffect(() => {
    const target = marker.current;
    if (!canAuto || target === null) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          request(nextOffset);
        }
      },
      { rootMargin: "100% 0px" },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [canAuto, nextOffset, request]);

  // After a layout switch, bring the row that was nearest the top back (AC-5).
  useEffect(() => {
    const id = anchor.current;
    anchor.current = null;
    if (id === null) return;
    document
      .querySelector(`[data-game-id="${id}"]`)
      ?.scrollIntoView({ block: "start" });
  }, [layout]);

  function pick(next: TopLayout) {
    if (next === layout) return;
    const rows = document.querySelectorAll<HTMLElement>("[data-game-id]");
    for (const row of rows) {
      if (row.getBoundingClientRect().bottom > 0) {
        anchor.current = Number(row.dataset.gameId);
        break;
      }
    }
    document.cookie = topLayoutCookie(next);
    setPicked(next);
  }

  function retryMore() {
    setAutoLoad(true);
    request(nextOffset);
  }

  const firstFailed = games.length === 0 && status === "error";
  const empty = loadedOnce && games.length === 0;
  const showSkeleton = games.length === 0 && !firstFailed && !empty;
  const isGrid = layout === "grid";

  if (firstFailed) {
    return (
      <ShelfError
        title={t("error.title")}
        body={t("error.body")}
        retryLabel={t("error.retry")}
        onRetry={() => {
          setGames([]);
          setNextOffset(0);
          setAutoLoad(true);
          request(0);
        }}
      />
    );
  }

  if (empty) {
    return (
      <Empty className="w-full flex-none py-16">
        <EmptyHeader>
          <EmptyMedia variant="icon" className="size-18 rounded-full">
            <Trophy aria-hidden className="size-8" />
          </EmptyMedia>
          <EmptyTitle className="text-lg">{t("empty.title")}</EmptyTitle>
          <EmptyDescription>{t("empty.body")}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button
            nativeButton={false}
            render={<Link href="/shelf" />}
            className="min-h-11 px-4"
          >
            {t("empty.shelf")}
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  return (
    <div className="flex w-full flex-col gap-4">
      <TopLayoutPicker layout={layout} onPick={pick} />
      {showSkeleton ? (
        <TopSkeleton layout={layout} label={t("loading")} />
      ) : (
        <ul className={isGrid ? gridClass : listClass}>
          {games.map((game) =>
            isGrid ? (
              <TopCard key={game.id} game={game} />
            ) : (
              <TopRow key={game.id} game={game} />
            ),
          )}
        </ul>
      )}
      {/* After the last real row, never the skeletons: the observer watches it. */}
      <div ref={marker} aria-hidden className="h-px" />
      {games.length > 0 && status === "error" ? (
        <p role="alert" className="text-center text-sm text-destructive">
          {t("moreError")}
        </p>
      ) : null}
      {hasMore && games.length > 0 && games.length < TOP_MAX ? (
        status === "error" ? (
          <Button
            type="button"
            variant="outline"
            onClick={retryMore}
            className="mx-auto min-h-11 px-6"
          >
            {t("retry")}
          </Button>
        ) : (
          <div
            role="status"
            aria-label={t("loading")}
            className="flex min-h-11 items-center justify-center"
          >
            <Loader2
              aria-hidden
              className="size-6 animate-spin text-muted-foreground"
            />
          </div>
        )
      ) : null}
      {!hasMore && games.length > 0 ? (
        <p className="text-center text-sm text-muted-foreground">{t("end")}</p>
      ) : null}
    </div>
  );
}
