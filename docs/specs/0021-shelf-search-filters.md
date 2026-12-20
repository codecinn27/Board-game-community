# 0021. Shelf search and filters

**Date**: 2026-12-08
**Status**: In Progress

## Update: 2026-12-20

- Amendment (owned games by default): the shelf now starts with an "All owners" pick, so only games with at least one owner show (111 of 1,054 on 2026-12-20). Removing it, or emptying the named owners, shows every game; the address writes that as `games=all` (AC-19 to AC-25, build steps 8 to 11).
- Changed with it: the Filters button number ignores the default, Clear all returns to the default and shows only when something differs from it (AC-11, AC-22), the count line reads "X of N games" while the default is on (AC-12, AC-22), and a search that only matches unowned games offers "Search all games" (AC-13, AC-23).

## Update: 2026-12-11

- Players is now a slider with two thumbs, instead of a minus and plus stepper. A game shows when it overlaps the range, and the address writes it as `players=3-5`. The saved mockup still shows one players thumb.
- Duration is now one slider with two thumbs, 0 to 300 minutes in 15 minute steps, instead of four fixed choices.
- The address writes duration as `time=30-90`.
- Mockup: [artifact](https://claude.ai/artifact/8fG5X5CPCCwVoiGqXTPsEU), saved as [Shelf filter sliders](<../design/shelf/Shelf filter sliders.html>). Design A (two thumbs) was chosen.

## Summary

The shelf becomes one list with a name search box and a Filters button (Design A) for owner, player count, duration, and category. Since 2026-12-20 it opens showing only games that at least one member owns (an "All owners" pick you can remove), because it is a community shelf and most catalog games have no owner. The By owner view is removed, since the owner filter does its job. Everything is filtered in the browser over data the page already loads, so results change instantly. The web address remembers the picks, so a filtered shelf can be shared. No database change is needed.

## Context

The shelf is one A to Z grid with four layouts. Past a few dozen games, finding "something for five people that fits in half an hour" means scrolling and opening cards one by one. The group will pass ten owners soon, so any owner control has to be searched by typing, not scanned.

Forces that shape the choice:

- The shelf is small (under a hundred games now). A timing run on made up data showed a plain pass over 10,000 games takes under 1 ms in Node on the engineer's PC.
- The shelf data read is cached on the server for 5 minutes, and `/shelf` reads `searchParams` only inside `Suspense` (Cache Components rule).
- The shelf data today carries one name per game (the page language) and no categories.
- The game sheet already adds a history entry so Back closes it, and the By owner view already has a type to search owner box (spec 0012, still `Assumed`) that can be moved into the filters. Two views with two owner controls would be two ways to do one job.

## Requirements

**User stories**:
- As a member planning a game night, I want to filter by players and time, so I see only games that fit.
- As a visitor, I want to type part of a name in either language, so I find a game fast.
- As a member, I want to send a friend a link to a filtered shelf.
- As a visitor, I want the shelf to open on the games members actually own, so I see the community's collection, not the whole catalog, and can still widen it to every game in one tap.

**Acceptance criteria**:

- **AC-1**: The shelf is one list of all games, with a name search box and a Filters button above it. There is no By owner view and no view switch.
- **AC-2**: Typing narrows the games at once. A game matches when its English or Chinese name contains the text, on both `/en` and `/zh`. Letter case, spaces, punctuation, and full width forms are ignored. Typos and pinyin do not match.
- **AC-3**: Filters opens a panel (from the bottom on phones, from the right from `md` up) with Owner, Players, Duration, and the three category groups (game feel, theme, mechanics).
- **AC-4**: The owner box lists every member who owns a game, A to Z, before anything is typed. Typing ranks names that start with the text first, then names that contain it. Several owners can be picked, each shows as a removable chip, and a game matches when **any** picked owner has it. The box also holds the "All owners" default (AC-19 to AC-21).
- **AC-5**: Players is one slider with two thumbs, from 1 to the largest player count on the shelf, and the whole slider means no filter. A game matches when its player range **overlaps** the picked range, edges included (a 2 to 4 player game matches 4 to 6).
- **AC-6**: Duration is one slider with two thumbs from 0 to 300 minutes, in steps of 15. A right thumb at 300 means no upper limit, and the whole slider means no filter. A game matches when its play time range **overlaps** the picked range, edges included (a 15 to 45 minute game matches 45 to 90).
- **AC-7**: When a player or duration filter is on, a game with either end of that range missing is hidden.
- **AC-8**: Category choices match any within one group and all across groups. Only choices used by at least one game are listed, labelled in the page language.
- **AC-9**: Different filters combine, and the name search combines with them.
- **AC-10**: Results update on every pick while the panel is open. The panel button reads "Show N games" and only closes the panel.
- **AC-11**: The Filters button shows how many picks are on (the "All owners" default does not count, AC-22). Each pick shows as a removable chip under the search box, with a Clear all that also empties the search and returns to the default (AC-22).
- **AC-12**: With no search, no filter, and every game shown (`games=all`), the count reads as it does today; with only the "All owners" default on, it reads "X of N games" (AC-22). Otherwise it reads "X of N games" and is announced politely to screen readers.
- **AC-13**: When nothing matches, an empty state shows with a Clear all button (and "Search all games" when only unowned games match, AC-23).
- **AC-14**: The address carries the search and filters without a page load. Opening that address shows the same results in the first HTML. Unknown or invalid values are ignored.
- **AC-15**: With the panel open, Back closes the panel and keeps every pick, in the results and in the address.
- **AC-16**: Changing language keeps the search and filters. An old `?view=owner` link opens the shelf normally, with no error.
- **AC-17**: Opening and closing a game sheet, and changing layout, keep the search and filters. All four layouts show the filtered games.
- **AC-18**: All text is in English and Chinese, every control is at least 44px with a visible focus ring, the panel traps focus and closes on Escape, and Escape in an open owner list closes only the list.
- **AC-19**: Owned games by default. With no `owner` and no `games` in the address, the shelf shows only games with at least one owner, already in the first HTML (no flash of unowned games). An "All owners" chip shows in the chip row under the search box and in the panel's Owner box.
- **AC-20**: Removing "All owners" (its × in the chip row or in the Owner box) shows every game, owned or not, and writes `games=all`. Picking a named owner replaces "All owners" (the address writes `owner=…` and drops `games`). Removing the last named owner shows every game (`games=all`): an empty Owner box means no owner filter.
- **AC-21**: The first row of the Owner list is "All owners", with the number of games that have an owner, marked selected while the default is on. Choosing it clears the named owners and turns the default back on (no `owner` and no `games` in the address).
- **AC-22**: The default is not a pick: it adds nothing to the Filters button number. While it is on, the count line reads "X of N games", N being every game on the shelf. Clear all shows only when the picks or search differ from the default, and it returns to the default ("All owners" on, search empty, no other picks).
- **AC-23**: Search runs inside what the filters show, the default included. When the default is on, nothing owned matches, and at least one unowned game does, the empty state says that only games nobody owns match and offers "Search all games", which turns the default off (`games=all`) and keeps the search text. When no game at all matches, the empty state shows Clear all only.
- **AC-24**: Address: `games=all` (given once, exactly that value) means every game when no named owner is picked; with named owners it is ignored and never written; any other `games` value is ignored, so the default stays on. Shared links from before this change that carry no `owner` now open with the default on, which is accepted. Changing language keeps `games=all` (AC-16).
- **AC-25**: The new text ("All owners", the owned game count in the list, the unowned only empty state, "Search all games") is in English and Chinese with the same keys under `shelf.filter`, and every new control is at least 44px with a focus ring.

**Out of scope**: filters for time to learn, luck, strategy, and recommendation (they wait for the rating form), sorting choices, search on home, games grouped by owner, filtering by member location.

## Options considered

### Option 1: Plain pass in the browser (chosen)

Send one small search record per game with the page and check every record on each keystroke.

**Pros**:
- Instant, no network, no new library, handles Chinese substrings.
- Pure functions, easy to test.

**Cons**:
- Page weight grows with the number of games.
- No typo forgiveness.

### Option 2: Prebuilt index in the browser

Build lists such as owner to games, then intersect them.

**Pros**:
- Stays fast at tens of thousands of games.

**Cons**:
- More code and state for no difference anyone can feel at this size.

### Option 3: Search in Postgres

A database function takes the filters and returns matches.

**Pros**:
- The page stays light however big the shelf gets.

**Cons**:
- Every keystroke waits for the network, needs a migration and tests for the function, and breaks the one cached read the shelf has.

## Decision

**Chosen option**: Option 1, plain pass in the browser.

Filtering is a pure function over a per game search record, run in a client component that shows or hides the server rendered cards.

**Implementation skills**: `vercel-react-best-practices` (`vercel-labs/agent-skills`, `.claude/skills/vercel-react-best-practices/`) · `shadcn` (`shadcn-ui/ui`, `.claude/skills/shadcn/`)

## Rationale

The measured cost of a plain pass is far below one screen frame at any size this community will reach, so an index or a database search would add parts without a visible gain. Drawing cover images costs more than searching, which is why cards are hidden rather than removed and created again. Revisit with Option 3 if the shelf nears a thousand games.

## Feature design

**Design source**: Design A on the [search and filter canvas](https://claude.ai/artifact/8ExoTAiDrhzQDhMxYm4H5m), styled with `docs/design.md` tokens. Where the mockup differs from this spec, the spec wins: the mockup buckets duration by longest time (use overlap, AC-6) and suggests five owners before typing (list everyone, AC-4).

**Data model sketch**: no schema change. Reads `games` (`name`, `name_zh`, player and play time columns), `game_owners`, `profiles`, `feels`, `themes`, `mechanics`, and their link tables, all public read already.

Shape added to `ShelfData`:

| Field | Content |
|---|---|
| `search[]` | per game: `id`, `names` (normalized English and Chinese), `ownerIds`, `playersMin`, `playersMax`, `playTimeMin`, `playTimeMax`, `feels`, `themes`, `mechanics` (slugs) |
| `choices` | per group: the used choices as `{ slug, label }`, in `position` order |

**Interface surface**: no new endpoint or Server Action. The one public surface is the address of `/shelf`:

| Parameter | Value | Invalid input |
|---|---|---|
| `q` | search text, first 100 characters | symbols only means no search |
| `owner` | comma separated member ids | unknown ids dropped |
| `games` | `all`: every game, owned or not, when no named owner is picked (AC-24) | any other value ignored; absent means the "All owners" default |
| `players` | `from-to`, such as `3-5`, with `1 <= from <= to` | dropped |
| `time` | `from-to` in minutes, such as `30-90`; both on a 15 minute step, 0 to 300, and a `to` of 300 means no upper limit | dropped; `0-300` is no filter |
| `feel`, `theme`, `mechanic` | comma separated slugs | unknown dropped |
| `view` | no longer read | ignored |

A repeated parameter is ignored.

Rules for reading and writing the address:
- Written order is `q`, `owner`, `games`, `players`, `time`, `feel`, `theme`, `mechanic`. Values in a list follow the order the panel shows them, not the order picked.
- Build it with `URLSearchParams`, so `%` and other marks in `q` are encoded. The 100 character cap counts code points.
- Parameters the shelf does not know (for example `utm_source`) are kept.
- Dropped bad values stay in the address until the first change.
- A `players` range above the largest on the shelf is kept: it shows as picked and matches nothing.

**Value sourcing**:

| Action | Value produced or displayed | Source |
|---|---|---|
| Match a name | normalized names | `games.name`, `games.name_zh`, through `normalizeSearch` in `shelf-filter.ts` (NFKC first, then lowercase, then drop punctuation, symbols, spaces). Do not change `normalizeName` in `batch.ts`: it must stay the same rule as `games.name_normalized` |
| List owners | name, id, game count | `ShelfData.owners`, reduced to `{ memberId, name, gameCount }` for members with at least one game |
| Players slider end | largest player count | highest `players_max` in `search[]`, at least 1; raised to the picked number when a link asks for more |
| Duration range | bounds | `TIME_MAX` 300 and `TIME_STEP` 15 in `shelf-filter.ts`; overlap is `min <= to && max >= from`, with no `to` limit at 300 |
| Category label | text in page language | `categoryLabel(choice, locale)` |
| Count line, panel button | matched and total | length of the filter result and of `search[]` |
| Chips | text and order | panel order: owner name, "3 to 5 players", one duration chip ("30 to 90 min", "Up to 90 min", "30 min or more"), category labels |
| Filters button number | picks on | each owner and category pick counts 1, a player range counts 1, a duration range counts 1, the search text counts 0, the "All owners" default counts 0 (AC-22) |
| Owned check | whether a game has an owner | `search[].ownerIds` not empty (from `game_owners`, read whole through `fetchAll`) |
| Owner scope | default, named owners, or every game | `Picks.owners` (named ids) and the new `Picks.allGames` (true from `games=all`): named owners win; else `allGames` false means owned only, true means no owner filter |
| "All owners" row count | games with an owner | the number of `search[]` records whose `ownerIds` is not empty |
| Count line N | every game on the shelf | length of `search[]` (1,054 on 2026-12-20), unchanged by the default |
| "Search all games" offer | whether unowned games match | the filter result with `allGames: true` and the same picks, compared with the current result |
| Clear all visible | picks differ from the default | `isDefault(picks)`: search empty, no picks, `allGames` false |
| First server render | starting picks | `searchParams`, read in `ShelfLoader` |
| Render after returning to the page | picks | `window.location.search` on mount; after that the held picks |

**Component structure**:
- One client wrapper, `ShelfFilters`, is placed by `ShelfContent`. It owns the count line, the search row, the chips, the grid, and the empty state.
- It receives `items: { id, card: ReactNode }[]` (cards rendered on the server) and renders `<li key hidden={!match}>` as the children of `ShelfLayoutGrid`. Cards are hidden, never removed, and the list stays mounted when nothing matches.
- The count line is a `role="status"` element present in the server HTML.
- Browser tests count visible cards with `li:not([hidden])`.

**Key invariants**:
- The picks held in `ShelfFilters` are the truth while the page is open. The address is a copy of them.
- Every address write uses `window.history.replaceState(null, "", url)`. Pass `null`, never `history.state`, or Next's router keeps the old address and writes it back.
- Every write is skipped unless the current path is still the shelf.
- Changing only the query never remounts the page, so on every `popstate` while the shelf is visible, write the held picks again.
- On mount the address wins over the server's starting picks (a cached page can be shown again with an old render).
- **While the panel is open, the address is not written.** Opening the panel adds one history entry with the same address. Every way of closing (button, dimmed area, Escape, Back) ends by popping that entry, then the picks are written once. This also keeps under Safari's limit on history writes.
- `history.back()` is not instant: the panel's backdrop stays and blocks taps until `popstate` arrives, so a card tap cannot push the game sheet's entry first. Reopening the panel before then keeps the existing entry (the same idea as `pendingBack` in `sheet-store.ts`).
- Results update on each keystroke. The address write for typing waits about 300 ms and is flushed when the search box loses focus.
- When the page is hidden or unmounted (a layout effect cleanup, since Next keeps hidden pages alive), cancel any pending write (never flush it, the address has already changed) and close the panel without calling `history.back()`.
- Escape with the owner list open closes only the list: the panel's `onOpenChange` cancels the close when `eventDetails.reason === "escape-key"` and the list is open.
- No search and no picks means the "All owners" default: every game with an owner, in the same A to Z order as today. Every game shows only with `allGames` (`games=all`) and no named owner (AC-19, AC-20).
- `EMPTY_PICKS` (now the default) has `allGames: false`; Clear all and "All owners" both return exactly to it.
- Client code imports only pure modules, never `@/lib/games/shelf` at run time.

**Security model**: everyone can search; all data shown is already public. Address values are only ever matched against known values or drawn as text. Member ids in a shared link are public profile ids. Member location stays out of the search record.

**SEO**: the canonical address stays `/shelf` (current `getAlternates`), so filtered addresses are not separate pages.

**Failure and edge cases**: a failed shelf read shows the existing error block; an empty shelf shows the existing empty state with no search box; with no JavaScript, a shared link still shows filtered results.

**Configuration required**: none.

**Critical test scenarios**:
- Name in either language on either locale, with symbols and full width input, verifies **AC-2**
- 15 to 45 minute game against several ranges; the open right end; a game with one missing end, verifies **AC-6**, **AC-7**
- Two owners plus one feel and two mechanics, verifies **AC-4**, **AC-8**, **AC-9**
- Shared address with good and junk values, verifies **AC-14**
- Browser test: pick in the panel, press Back, check results and address; press Forward and check they still agree; then open a game sheet and close it, verifies **AC-15**, **AC-17**
- Browser test: type and press Back at once; the previous page's address is unchanged, verifies **AC-14**
- Escape with the owner list open leaves the panel open, verifies **AC-18**
- Browser test: filter and change language; open `/shelf?view=owner`, verifies **AC-1**, **AC-16**
- Keyboard only run at 360px and 1280px, verifies **AC-18**

## Build plan

Build on top of `main` (it has the layout picker). Ordered as a tracer bullet: one thin thread first.

1. Pure module `src/lib/games/shelf-filter.ts`: `normalizeSearch`, parse and write the address, and the match function, with tests. satisfies **AC-2**, **AC-5** to **AC-9**, **AC-14**
2. Thin thread: add both names to the shelf read, the `ShelfFilters` wrapper described under Component structure, the search box, count line, empty state, and `q` in the address, satisfies **AC-1**, **AC-2**, **AC-12**, **AC-13**, **AC-17**
3. Filters panel on shadcn `Dialog` with the sliders (Base UI `Slider`, used directly like `Dialog`), the chips, Clear all, the button number, and the history handling above, satisfies **AC-3**, **AC-5**, **AC-10**, **AC-11**, **AC-15**
4. Owner picker: turn `owner-filter.tsx` into the panel's owner box (list drawn in the flow, with game counts), keeping `rankOwners` and `toggleOwner`, satisfies **AC-4**
5. Duration and categories: read categories as one embedded query on `games` (one row per game, with its feels, themes, and mechanics) and derive both `search[]` slugs and the used `choices` from it, then the two filter groups, satisfies **AC-6**, **AC-7**, **AC-8**, **AC-9**
6. Remove the By owner view: `shelf-switch.tsx`, `owner-shelves.tsx`, `parseShelfView` and `ShelfView`, `visibleOwners`, the grouped games in `buildOwnerShelves`, their messages and tests (including `e2e/shelf.spec.ts` and `e2e/shelf-add-button.spec.ts`), and the two By owner rules in `AGENTS.md`. Mark spec 0012 superseded by this one and add an update note to spec 0007, satisfies **AC-1**, **AC-16**
7. English and Chinese messages (`shelf.filter`, sent through `IntlClientProvider`), a block on `/design`, rules in `docs/design.md`, and browser tests in `e2e/shelf.spec.ts`, satisfies **AC-18**, **AC-14** to **AC-17**

Amendment of 2026-12-20 (owned games by default), built on the same branch as spec 0025 (`feat/27-top1000-pagination`, the engineer's choice):

8. [ ] Pure rules in `shelf-filter.ts`: `Picks.allGames` (default false), the owner scope rule in the match (named owners, else owned only unless `allGames`), `isDefault`, `isFiltering` true while the default is on, `parsePicks` and `writeQuery` for `games=all` (ignored with named owners), with tests for every row of AC-24. satisfies **AC-19**, **AC-20**, **AC-22**, **AC-24**
9. [ ] `ShelfFilters`: the "All owners" chip in the chip row (its × sets `allGames`), the count line while the default is on, Clear all shown only when not at the default, and the empty state with "Search all games" when only unowned games match. `ShelfLoader` passes the default from the address, so the first HTML hides unowned games. satisfies **AC-12**, **AC-13**, **AC-19**, **AC-20**, **AC-22**, **AC-23**
10. [ ] `OwnerFilter`: an "All owners" first row with the owned count and selected state, an "All owners" chip in the box while the default is on, picking a named owner clears `allGames`, removing the last named owner sets `allGames`. satisfies **AC-4**, **AC-20**, **AC-21**
11. [ ] English and Chinese messages for the new text, and browser checks: the default count on `/shelf`, remove "All owners" and see every game, a search for an unowned game with "Search all games", Clear all back to the default; update `e2e/shelf.spec.ts` where it counts visible cards (the default now hides unowned games). satisfies **AC-23**, **AC-25**, **AC-14**

## Consequences

**Positive**:
- Finding a game takes a few taps, with no waiting.
- A filtered view can be shared.
- One shelf and one owner control, with less code to keep.

**Negative or tradeoffs**:
- Nobody can browse games grouped under each member any more; picking one owner is the replacement.
- Every visit downloads the search record for every game.
- A game with incomplete details disappears under player or duration filters, so gaps in data become visible work.
- Overlap matching can offer a game that runs past the chosen time.
- The history handling around the panel is the most fragile part and needs a browser test.

- (2026-12-20) Most of the catalog (943 of 1,054 games) is hidden until someone removes "All owners"; a visitor looking for an unowned game has one extra tap, and old shared links without `owner` now open narrower than before.
- (2026-12-20) The server still renders every card and the browser hides the unowned ones, so the page HTML still carries all 1,054 cards.

**Neutral**:
- Rating filters need their own update to this spec once the rating form exists.
- (2026-12-20) A game whose last owner leaves drops out of the default view at the next cache refresh (up to 5 minutes, or at once after `revalidateGames()`).

## Follow-up

- [ ] Create `feat/21-search-filters` from `main` before building, after the batch add work is committed (engineer's choice)
- [ ] Native reader check of the new Chinese text
- [ ] (2026-12-20) Measure the shelf HTML size and first load on a phone; with 1,054 cards and 111 shown by default, rendering only owned cards on the server and loading the rest on "Show all" may become worth a spec of its own.
- [ ] `getShelfData` reads with no paging and Supabase returns at most 1,000 rows by default. `game_owners` is the flat table that can reach that; categories are read one row per game
