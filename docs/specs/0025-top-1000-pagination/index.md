# 0025. Top 1000 pagination by rank range

**Date**: 2026-12-18
**Status**: In Progress

## Update: 2026-12-20

- Ratified by `/architect`: the assumption /develop built on holds and this is now the deliberated spec (was `Assumed`). It stays a spec of its own; spec 0024 points here for paging.
- New: the tab remembers each page it loaded for 5 minutes (AC-10, not built yet).
- Settled: an empty rank range keeps its chip and shows a message (AC-12); a page change brings the chips to the top (AC-5); every page shares one title and canonical address (AC-14); no warm up before a page is picked; delivery stays a static shell plus a cached Server Action (the reasoning is in `rationale.md`).

## Summary

The Top 1000 page shows one rank range at a time: page 3 is every shelf game ranked 201 to 300, so a page can hold fewer than 100 games. You pick a page from ten rank chips above the list, or from Previous and Next under it, and the page number lives in the address (`?page=3`), so links, refresh, Back, and Forward all work. The rows still load in the browser through a cached Server Action, and the tab now remembers each page it loaded for 5 minutes, so going back to a page is instant.

## Requirements

**User stories**:
- As a visitor or member, I want to jump straight to a rank range (say the 500s), so I can browse the part of the Top 1000 I care about without scrolling through everything above it.
- As a visitor, I want a link to page 4 to open page 4, so I can share a range with a friend.
- As a visitor, I want Back and Forward to move between pages I visited, and Back from a game to return to the same row, so browsing feels like any other site.
- As the site owner, I want paging to cost the server little: one database read per page per 5 minutes, whatever the traffic.

**Acceptance criteria**:
- **AC-1**: A page is a rank range. Page `p` (1 to 10) lists every game whose `bgg_rank` is from `(p - 1) * 100 + 1` to `p * 100`, owned or not, ordered by `bgg_rank` then `id`, each showing BGG's own rank (a rank with no game leaves a gap). A page may hold fewer than 100 games; ties may push a range past 100 rows, which is accepted.
- **AC-2**: The page comes from `?page=` in the address. Only `1` to `10` written as plain digits count (`?page=03`, `?page=2.5`, `?page=abc`, `?page=0`, `?page=11`, and a missing value all mean page 1). The address of page 1 carries no `page` parameter; other query parameters are kept as they are.
- **AC-3**: Ten page chips sit above the list under a "Jump to ranks" label, inside a `nav` labelled "Pages": five per row on a phone, ten in one row from `md`. Each chip shows the page number over its rank range (`3` over `201–300`) on one line at 360px, is a real link to that page's address, is at least 44px tall (52px as built), and has the label "Page 3, ranks 201–300" (Chinese "第 3 页，第 201–300 名"). The current chip is filled with the primary color and carries `aria-current="page"`; no other chip does.
- **AC-4**: A plain click on a chip, Previous, or Next moves to that page with no full reload: the address changes through `history.pushState`, and the list shows that page. A click with a modifier key, open in new tab, and copy link behave as a normal link. Back and Forward move between visited pages, a refresh stays on the page, and switching language keeps `?page=`.
- **AC-5**: When the page changes (chip, Previous, Next, Back, Forward), the chips come to the top of the view (below the header). This does not happen on the first page shown, on a restored page (AC-11), or when Back only closes the game sheet (the page did not change).
- **AC-6**: Above the rows, a heading reads "Ranks 201–300" with "Page 3 of 10" under it, and the List and Grid picker of spec 0024 AC-5 sits beside them. The picked layout carries over to every page through its cookie.
- **AC-7**: Under the rows, Previous and Next sit in two equal halves (centered, at most `max-w-xl` from `md`): page 1 shows only Next, in the right half; pages 2 to 9 show Previous in the left half and Next in the right half; page 10 shows only Previous, in the left half, then the line "That is every ranked game on the shelf." when the page has rows. Each is a real link (`rel="prev"` / `rel="next"`) at least 56px tall, showing "Previous" or "Next" over the range it leads to ("Ranks 301–400"), the range on one line at 360px.
- **AC-8**: The Server Action `loadTopPage(locale, page)` refuses an unknown language, and any page that is not a whole number from 1 to 10 (0, 11, 2.5, `NaN`, a string), with `{ ok: false }` and no database read. A failed read is logged and answers `{ ok: false }`.
- **AC-9**: Each page is one cached server read, keyed by page only (both names come back and the Action picks the language), with the 5 minute `games` cache profile and `GAMES_TAG`, so many visitors loading the same page cause one database read per 5 minutes, and a write that calls `revalidateGames()` refreshes every page.
- **AC-10**: The tab remembers each page it loaded, per language, for 5 minutes from the time it arrived. Coming back to a remembered page (by chip, Previous, Next, Back, or Forward) shows its rows at once, with no skeleton and no request. A page older than 5 minutes is fetched again; a failed page is never remembered; a full reload starts with nothing remembered.
- **AC-11**: Back from another page of the site returns to the same row: the page shown, its rows, the layout, and the scroll position are saved in `sessionStorage` per language (after the page arrives, while scrolling at most every 250ms, on unmount, and on `pagehide`). A save restores only when it is less than 5 minutes old and its page equals the page in the address; it then shows those rows with no request and scrolls to the saved place after the first paint.
- **AC-12**: States. While a page loads, 8 skeleton rows (or cards in Grid) show and the chips, Previous, and Next stay usable. If a page fails, the standard error block shows with "Try again" (which reads the page again), and the chips, Previous, and Next stay usable. A range with no games shows "No games ranked 201–300 yet", a short line, and a "Go to the shelf" link; its chip stays enabled.
- **AC-13**: In the List layout the rank column is 3.5rem on a phone (4rem from `md`). The rank is right aligned and grows to the left when wider than its column, so "1,000" never overlaps its cover at 360px or 1280px.
- **AC-14**: All new text lives in `top1000.pages.*` and `top1000.empty.*`, with the same keys in English and Chinese. Every `?page=` shares the page title "Top 1000" and the canonical `/top-1000` (with hreflang) from `getAlternates("/top-1000")`; the server never reads `?page=`, so the page shell stays static.
- **AC-15**: At 360px and 1280px, in both languages, on pages 1, 5, and 10, there is no sideways page scroll, nothing overflows a row, card, chip, or step, and every target is at least 44px.

## Decision

**Chosen option**: keep the page shell static and fetch each rank range in the browser through a cached Server Action, with the page in `?page=`, a rank chip grid, Previous and Next, and pages remembered in the tab for 5 minutes.

The page reads `?page=` only in the browser, reads that rank range through `loadTopPage` backed by one `"use cache"` read per page, and draws the Option 1 "Rank grid" from the [Top 1000 pagination options](https://claude.ai/artifact/ECaEr5u3MQwBVWHGEFmRJb) board (saved as [`docs/design/top-1000/Top 1000 pagination options.html`](../../design/top-1000/Top%201000%20pagination%20options.html)).

**Implementation skills**: `vercel-react-best-practices` (`vercel-labs/agent-skills`, `.claude/skills/vercel-react-best-practices/`) · `shadcn` (`shadcn-ui/ui`, `.claude/skills/shadcn/`)

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Data model sketch**: no change. Reads `game_stats` (the view over `games`): `id`, `name`, `name_zh`, `bgg_rank`, `cover_path`, `cover_tint`, `players_min`, `players_max`, `play_time_min`, `play_time_max`, `owner_count`, `avg_recommendation`. No new table, column, index, or migration; `bgg_rank` stays written only by the n8n batch APIs (spec 0024 AC-12).

**API surface**:
| Surface | Kind | Key inputs | Key outputs | Auth | Key errors |
|---|---|---|---|---|---|
| `loadTopPage(locale, page)` in `src/components/top-1000/actions.ts` | Server Action (POST) | `locale` (passed in, a Server Action has no route), `page` (1 to 10) | `{ ok: true, page: { page, games } }` (`TopPage`, built by the pure `buildTopPage`) | public | bad language or page → `{ ok: false }`, no read; read error → logged, `{ ok: false }` (AC-8) |
| `getTopGamesPage(page)` in `src/lib/games/top-1000.ts` | `"use cache"` read | `page` | `TopRow[]` in rank then id order | public client (`createPublicClient`) | a page outside 1 to 10 throws; a query error throws and is not cached |
| `/en/top-1000?page=N`, `/zh/top-1000?page=N` | page | `?page=` read in the browser only | the static shell; the list renders after the browser reads the page | public | an invalid `?page=` shows page 1 (AC-2) |

**Value sourcing**:
| Action | Value produced / displayed | Source |
|---|---|---|
| list | page number | `?page=` from `window.location.search`, through `parseTopPage` (AC-2); updated on our own `pushState` and on `popstate` |
| list | rank range of a page ("201–300") | derived from the page: `topPageRanks` / `topPageRange` (`(p - 1) * 100 + 1` to `p * 100`) |
| read | rows of a page | `game_stats` where `bgg_rank` is from first to last, order `bgg_rank`, `id` (AC-1) |
| row | rank shown | `game_stats.bgg_rank` through `format.number` (spec 0024 AC-4) |
| row | name and sub name | `name`, `name_zh` by language (`localized`, spec 0024 AC-4) |
| chip | label and current state | page number, its range, and the current page (AC-3) |
| chip, step | link address | current `pathname` plus `topPageSearch(search, page)` (no `page` for page 1, other params kept) |
| step | which steps show and where | the current page against 1 and `TOP_PAGES` (10) (AC-7) |
| heading | "Page 3 of 10" | the current page and `TOP_PAGES` |
| list | remembered page | an in memory map in the browser module, key `{locale}:{page}`, holding the page and the time it arrived; fresh while under 5 minutes (`TOP_RESTORE_MS`) (AC-10) |
| list | restored rows and scroll | `sessionStorage` key `top-1000:{locale}`: `savedAt`, `page`, `games`, `layout`, `scrollY` (AC-11) |
| list | layout | `picked` in this page, else the save's layout, else the `top-1000-layout` cookie (spec 0024 AC-5) |
| page | title, canonical, hreflang | fixed: `top1000.meta` and `getAlternates("/top-1000")`, the same for every page (AC-14) |

**Key invariants**:
- The server never reads `?page=`; only the browser does. The page shell stays prerendered and static.
- `isTopPage` guards every read: the Action and the cached read refuse anything but a whole number from 1 to 10 before any query.
- Exactly one chip has `aria-current="page"`, and it matches the page in the address.
- A remembered page or a restored save is at most 5 minutes old; nothing older is shown without a fetch.
- Client code imports only `top-1000-shared.ts` and `top-1000-storage.ts` from `src/lib/games` at run time, never `top-1000.ts` (it pulls the cached Supabase read into the browser bundle).

**Security model**: a public, read only page for everyone, guests included. The read goes through the public Supabase client under the existing public read policy on `game_stats`; no session, no write, no personal data. No new rate limit: inputs are checked before any read, and the cache bounds database load to one read per page per 5 minutes.

**Configuration required**: none.

**Critical test scenarios**:
- Happy path (Vitest): `buildTopPage` keeps BGG's own ranks with gaps, the `/zh` name and sub name, and owner counts; `topPageRanks(3)` is 201 to 300 and `topPageRange(10)` is "901–1000". Verifies **AC-1**.
- Page parsing (Vitest): `parseTopPage` gives 3 for "3" and 1 for missing, "0", "11", "abc", "2.5", "03", " 3"; `topPageSearch` drops `page` for page 1 and keeps other params. Verifies **AC-2**.
- Action guards (Vitest, a mock counts reads): pages 0, 11, 2.5, `NaN`, -1, "3" and language "fr" give `{ ok: false }` with no read; a failed read gives `{ ok: false }`. Verifies **AC-8**.
- Chips and steps (Vitest render): ten chip links with ranges, one `aria-current`; Next only on page 1, both on page 5, Previous only on page 10; Chinese labels on `/zh`. Verifies **AC-3**, **AC-7**, **AC-14**.
- Page memory (Vitest on the pure helper with a fake clock): a page remembered at time t is returned until t + 5 minutes and not after; keys differ per language; a failed page is never stored. Verifies **AC-10**.
- Save (Vitest): a save restores only with a matching page under 5 minutes; an empty page restores; a bad page or layout is refused. Verifies **AC-11**.
- Browser (Playwright at 360px and 1280px): chip 3 sets `?page=3` and shows 201 to 300; Back shows page 1; going 3 → 4 → Back to 3 makes no new request; page 10 shows Previous only and the end line; rank 1,000 sits left of its cover; no sideways scroll. Verifies **AC-4**, **AC-5**, **AC-7**, **AC-10**, **AC-13**, **AC-15**.

## Build plan

Built on 2026-12-18 by `/develop` on the assumed decision; the ratify added task 7.

1. [x] Shared pure helpers in `src/lib/games/top-1000-shared.ts`: `TOP_PAGE_SIZE`, `TOP_PAGES`, `isTopPage`, `parseTopPage`, `topPageRanks`, `topPageRange`, `topPageSearch`, the `TopPage` type; the blocks of 50 (`TOP_BLOCK_SIZE`, `TOP_OFFSETS`, `isTopOffset`, `TopBlock`) removed, with tests. Satisfies **AC-1**, **AC-2**
2. [x] The cached read `getTopGamesPage(page)` and the pure `buildTopPage` in `src/lib/games/top-1000.ts`, and the Action `loadTopPage` in `src/components/top-1000/actions.ts`, with tests. Satisfies **AC-1**, **AC-8**, **AC-9**
3. [x] The save keyed by page in `src/lib/games/top-1000-storage.ts`, with tests. Satisfies **AC-11**
4. [x] `TopPagePicker`, `TopPagePickerSkeleton`, and `TopPageSteps` in `src/components/top-1000/top-page-picker.tsx`, with render tests; messages `top1000.pages.*` and the new `top1000.empty.*` in both languages. Satisfies **AC-3**, **AC-7**, **AC-14**
5. [x] `TopGamesList` in `src/components/top-1000/top-games-list.tsx`: the page from `?page=` (`useSyncExternalStore` on `popstate` and our own event), `pushState` moves, a `PageList` per page and language, scroll to the chips on a page change, heading and count, states; the scroll observer, spinner, and blocks removed. Satisfies **AC-2**, **AC-4**, **AC-5**, **AC-6**, **AC-11**, **AC-12**
6. [x] The List rank column at 3.5rem on a phone with the rank growing to the left (`top-row.tsx` and the skeleton). Satisfies **AC-13**
7. [ ] Page memory: a small module in `src/components/top-1000/` (or a pure helper in `src/lib/games/` with the map kept by the caller) holding `{locale}:{page}` → the page and its arrival time, with `rememberTopPage` and `recallTopPage(key, now)` fresh under `TOP_RESTORE_MS`. `PageList` checks, in order, the save (AC-11, when its page matches), then the memory (show at once, no request), then fetches and stores the result only when it is `ok`. Tests with a fake clock. Satisfies **AC-10**
8. [ ] Browser check at 360px and 1280px in both languages: pages 1, 5, 10, Back and Forward, 3 → 4 → 3 with no second request, rank 1,000, no sideways scroll. Satisfies **AC-4**, **AC-5**, **AC-10**, **AC-13**, **AC-15**

## Consequences

**Positive**:
- Any rank range is one tap away, and a link opens the same range for whoever receives it.
- Database load stays at one read per page per 5 minutes, whatever the traffic, and returning to a page in the same tab costs nothing once AC-10 lands.
- The chip labels are exactly true: page 3 is ranks 201 to 300, nothing else.
- The page shell stays static, so the CDN serves it.

**Negative / tradeoffs**:
- Each new page in a visit is a POST to a Vercel function, so the first pick after a quiet spell can wait on a cold start (often a few hundred ms, sometimes about a second). Search engines see the shell only, never the rows.
- Pages are uneven: page 1 holds 71 games today, page 10 holds 99, and a range with no games shows only a message.
- Remembered pages and restored saves can be up to 5 minutes old, for example an "Owned · N" from before a member tapped "I own this"; this is accepted with no refetch.
- Two kinds of browser memory now exist side by side (the in memory pages and the `sessionStorage` save), each with its own 5 minute window.

**Neutral**:
- Spec 0024 AC-3, AC-6, AC-7, AC-8, and AC-10 (blocks of 50, scroll loading, block offsets, the block save, the "load more" states) are replaced by this spec; 0024 points here.
- `/top-200` still redirects to `/top-1000`, which opens page 1.

## Follow-up

- [ ] If first pick latency on the live site is measured above about 300ms (DevTools Timing on the `loadTopPage` POST), revisit prebuilt pages per rank range (Option 2 in `rationale.md`), which removes the Action and the cold start.
- [ ] Turn the browser check (build task 8) into a Playwright spec in `e2e/` with `/test`.
