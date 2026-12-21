"use client";

import { Trophy } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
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
import { cn } from "@/lib/utils";
import {
  layoutFromCookies,
  topLayoutCookie,
  type TopLayout,
} from "@/lib/games/top-1000-layout";
import { scrollDeltaToKeepInPlace } from "@/lib/games/top-1000-scroll";
import {
  parseTopPage,
  TOP_PAGES,
  TOP_RESTORE_MS,
  topPageRange,
  topPageSearch,
  type TopGame,
} from "@/lib/games/top-1000-shared";
import {
  parseTopSave,
  serializeTopSave,
  topSaveKey,
  type TopSave,
} from "@/lib/games/top-1000-storage";
import { loadTopPage } from "./actions";
import { TopCard } from "./top-card";
import { TopLayoutPicker } from "./top-layout-picker";
import {
  TopPagePicker,
  TopPagePickerSkeleton,
  TopPageSteps,
} from "./top-page-picker";
import { TopRow } from "./top-row";

const SKELETONS = 8;
const SAVE_THROTTLE_MS = 250;
/** Fired after this list moves to another page with `history.pushState`. */
const PAGE_EVENT = "top-1000:page";

const listClass = "flex flex-col";
const gridClass =
  "grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-5 md:gap-x-4 xl:grid-cols-8";

type Status = "loading" | "ready" | "error";

const noSubscription = () => () => {};

/** The saved layout, or null on the server and until the browser has it (AC-5). */
function useCookieLayout(): TopLayout | null {
  return useSyncExternalStore(
    noSubscription,
    () => layoutFromCookies(document.cookie),
    () => null,
  );
}

function subscribeUrl(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener(PAGE_EVENT, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(PAGE_EVENT, onChange);
  };
}

/**
 * The page from `?page=` (spec 0025), or null on the server and until the
 * browser has it. Back and Forward (`popstate`) and our own moves update it.
 */
function useUrlPage(): number | null {
  return useSyncExternalStore(
    subscribeUrl,
    () => parseTopPage(new URLSearchParams(window.location.search).get("page")),
    () => null,
  );
}

/** The address of a page: this path, `?page=N` (none for page 1), other params kept. */
function pageHref(page: number): string {
  return window.location.pathname + topPageSearch(window.location.search, page);
}

/** Moves to a page without a reload; Back returns to the page before. */
function goToPage(page: number) {
  window.history.pushState(null, "", pageHref(page));
  window.dispatchEvent(new Event(PAGE_EVENT));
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
 * The Top 1000 list in pages of one rank range each (spec 0024, pages from
 * spec 0025). It waits for the browser to give the page, the saved layout,
 * and the saved list, so the wrong view never flashes.
 */
export function TopGamesList() {
  const t = useTranslations("top1000");
  const locale = useLocale();
  const cookieLayout = useCookieLayout();
  const saved = useSavedList(locale);
  const page = useUrlPage();

  if (page === null || cookieLayout === null || saved === undefined) {
    return (
      <div className="flex w-full flex-col gap-4">
        <TopPagePickerSkeleton />
        <TopSkeleton layout="list" label={t("loading")} />
      </div>
    );
  }
  return (
    <Pages
      page={page}
      cookieLayout={cookieLayout}
      saved={saved !== null && saved.page === page ? saved : null}
    />
  );
}

/** The page chips and one page's list, which starts fresh on every page. */
function Pages({
  page,
  cookieLayout,
  saved,
}: {
  page: number;
  cookieLayout: TopLayout;
  saved: TopSave | null;
}) {
  const locale = useLocale();
  const nav = useRef<HTMLDivElement>(null);
  const shown = useRef(page);

  // A new page, by a chip, Next, Back, or Forward: bring the chips to the top.
  // The first page shown keeps its place, so a restored list stays put.
  useEffect(() => {
    if (shown.current === page) return;
    shown.current = page;
    nav.current?.scrollIntoView({ block: "start" });
  }, [page]);

  return (
    <div ref={nav} className="flex w-full scroll-mt-20 flex-col gap-4">
      <TopPagePicker page={page} hrefFor={pageHref} onPick={goToPage} />
      <PageList
        key={`${locale}:${page}`}
        page={page}
        cookieLayout={cookieLayout}
        saved={saved}
      />
    </div>
  );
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
            className="grid grid-cols-[3.5rem_4rem_minmax(0,1fr)] items-center gap-x-3 border-b py-2.5 md:grid-cols-[4rem_4.5rem_minmax(0,1fr)] md:gap-x-4"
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
 * One page from the `loadTopPage` Server Action, read once when it mounts, or
 * restored from the save when it is this page's (Back from a game). The rows,
 * layout, and scroll place are saved per language in `sessionStorage`.
 */
function PageList({
  page,
  cookieLayout,
  saved: savedAtMount,
}: {
  page: number;
  cookieLayout: TopLayout;
  saved: TopSave | null;
}) {
  const t = useTranslations("top1000");
  const locale = useLocale();
  // Frozen at mount: our own saves change what the store holds.
  const [saved] = useState(savedAtMount);

  const [games, setGames] = useState<TopGame[]>(saved?.games ?? []);
  const [status, setStatus] = useState<Status>(
    saved === null ? "loading" : "ready",
  );
  const [picked, setPicked] = useState<TopLayout | null>(null);
  const layout = picked ?? saved?.layout ?? cookieLayout;
  const range = topPageRange(page);

  const started = useRef(false);
  const head = useRef<HTMLDivElement>(null);
  // Where the picker sat on screen just before a layout switch.
  const pickerTop = useRef<number | null>(null);
  const latest = useRef({ games, status, layout });
  useEffect(() => {
    latest.current = { games, status, layout };
  });

  const save = useCallback(() => {
    const { games: rows, status: now, layout: view } = latest.current;
    if (now !== "ready") return;
    try {
      window.sessionStorage.setItem(
        topSaveKey(locale),
        serializeTopSave({
          savedAt: Date.now(),
          page,
          games: rows,
          layout: view,
          scrollY: window.scrollY,
        }),
      );
    } catch {
      // Private mode or a full store: Back then reads the page again.
    }
  }, [locale, page]);

  // Sets state only after the answer, so an effect may start it.
  const load = useCallback(async () => {
    const result = await loadTopPage(locale, page);
    if (!result.ok) {
      setStatus("error");
      return;
    }
    setGames(result.page.games);
    setStatus("ready");
  }, [locale, page]);

  // Mount: read the page (the status already reads loading), or restore the
  // scroll place after the first paint. The ref keeps Strict Mode to one read.
  useEffect(() => {
    if (saved === null) {
      if (!started.current) {
        started.current = true;
        void load();
      }
      return;
    }
    const frame = requestAnimationFrame(() =>
      requestAnimationFrame(() => window.scrollTo(0, saved.scrollY)),
    );
    return () => cancelAnimationFrame(frame);
  }, [saved, load]);

  // Save once the page is here, while scrolling, on pagehide, and on unmount.
  useEffect(() => {
    if (status === "ready") save();
  }, [games, layout, status, save]);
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

  // After a layout switch the page stays where it was: the rows change shape,
  // so the picker is put back at the same place on screen (AC-5).
  useLayoutEffect(() => {
    const before = pickerTop.current;
    pickerTop.current = null;
    const el = head.current;
    if (before === null || el === null) return;
    const delta = scrollDeltaToKeepInPlace(
      before,
      el.getBoundingClientRect().top,
    );
    if (delta !== 0) window.scrollBy(0, delta);
  }, [layout]);

  function pick(next: TopLayout) {
    if (next === layout) return;
    pickerTop.current = head.current?.getBoundingClientRect().top ?? null;
    document.cookie = topLayoutCookie(next);
    setPicked(next);
  }

  const isGrid = layout === "grid";

  return (
    <div className="flex w-full flex-col gap-4">
      <div ref={head} className="flex items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          <h2 className="text-lg font-semibold">
            {t("pages.heading", { range })}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t("pages.count", { page, total: TOP_PAGES })}
          </p>
        </div>
        <TopLayoutPicker layout={layout} onPick={pick} />
      </div>

      {status === "error" ? (
        <ShelfError
          title={t("error.title")}
          body={t("error.body")}
          retryLabel={t("error.retry")}
          onRetry={() => {
            setStatus("loading");
            void load();
          }}
        />
      ) : status === "loading" ? (
        <TopSkeleton layout={layout} label={t("loading")} />
      ) : games.length === 0 ? (
        <Empty className="w-full flex-none py-12">
          <EmptyHeader>
            <EmptyMedia variant="icon" className="size-18 rounded-full">
              <Trophy aria-hidden className="size-8" />
            </EmptyMedia>
            <EmptyTitle className="text-lg">
              {t("empty.title", { range })}
            </EmptyTitle>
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
      ) : (
        <ul
          className={cn(
            isGrid ? gridClass : listClass,
            "[overflow-anchor:none]",
          )}
        >
          {games.map((game) =>
            isGrid ? (
              <TopCard key={game.id} game={game} />
            ) : (
              <TopRow key={game.id} game={game} />
            ),
          )}
        </ul>
      )}

      <TopPageSteps page={page} hrefFor={pageHref} onPick={goToPage} />
      {page === TOP_PAGES && status === "ready" && games.length > 0 ? (
        <p className="text-center text-sm text-muted-foreground">{t("end")}</p>
      ) : null}
    </div>
  );
}
