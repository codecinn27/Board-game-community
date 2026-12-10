"use client";

import { useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { routing } from "@/i18n/routing";
import {
  parsePicks,
  writeQuery,
  type KnownValues,
  type Picks,
} from "@/lib/games/shelf-filter";

const TYPING_DELAY_MS = 300;

/**
 * Copies the picks into the address without a page load. Skipped once the
 * visitor has left the shelf. The state passed is `null`, never
 * `history.state`, or Next keeps the old address and writes it back.
 */
function writeAddress(picks: Picks) {
  const { pathname, search, hash } = window.location;
  if (!routing.locales.some((l) => pathname === `/${l}/shelf`)) return;
  const query = writeQuery(search, picks);
  const next = query === "" ? "" : `?${query}`;
  if (next === search) return;
  window.history.replaceState(null, "", `${pathname}${next}${hash}`);
}

/**
 * The search and filter picks (spec 0021). The picks held here are the truth
 * while the page is open and the address is a copy of them. While the filters
 * panel is open the address is not written: the panel holds one history entry
 * of its own, so Back closes it and keeps every pick.
 */
export function useShelfPicks(initial: Picks, known: KnownValues) {
  const [picks, setPicks] = useState(initial);
  const [panelOpen, setPanelOpen] = useState(false);
  const held = useRef(initial);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The panel holds a history entry, and we have asked the browser to pop it.
  const entry = useRef(false);
  const popping = useRef(false);

  function cancelWrite() {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }

  function leavePanel() {
    entry.current = false;
    popping.current = false;
    setPanelOpen(false);
  }

  // On mount, and each time a page kept hidden is shown again, the address
  // wins over what the server rendered.
  const readAddress = useEffectEvent(() => {
    const next = parsePicks(new URLSearchParams(window.location.search), known);
    held.current = next;
    setPicks(next);
  });

  const onPopState = useEffectEvent(() => {
    cancelWrite();
    if (entry.current) leavePanel();
    writeAddress(held.current);
  });

  // The address has already changed by the time the page hides, so a pending
  // write is dropped, never flushed, and the panel closes without going back.
  const onHide = useEffectEvent(() => {
    cancelWrite();
    leavePanel();
  });

  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address only exists in the browser
    readAddress();
    const listener = () => onPopState();
    window.addEventListener("popstate", listener);
    return () => {
      window.removeEventListener("popstate", listener);
      onHide();
    };
  }, []);

  /** Writes a waiting search to the address now. */
  function flush() {
    if (timer.current === null) return;
    cancelWrite();
    writeAddress(held.current);
  }

  function update(next: Picks, { typing = false } = {}) {
    held.current = next;
    setPicks(next);
    cancelWrite();
    if (entry.current) return;
    if (typing) timer.current = setTimeout(flush, TYPING_DELAY_MS);
    else writeAddress(next);
  }

  function openPanel() {
    if (entry.current) return;
    flush();
    window.history.pushState(null, "", window.location.href);
    entry.current = true;
    setPanelOpen(true);
  }

  /**
   * Asks to close. `history.back()` is not instant, so the panel stays, and
   * blocks taps behind it, until the browser reports the entry is gone.
   */
  function closePanel() {
    if (!entry.current || popping.current) return;
    popping.current = true;
    window.history.back();
  }

  return { picks, update, flush, panelOpen, openPanel, closePanel };
}
