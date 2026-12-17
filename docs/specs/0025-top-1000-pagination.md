# 0025 · Top 1000 pagination

**Status**: Assumed
**Date**: 2026-12-18
**Authorized by**: Code Cinn, during /develop

## Owed decision

How `/top-1000` splits its list into pages instead of loading blocks of 50 as you scroll (spec 0024 AC-3, AC-6, AC-7, AC-8, AC-10): what one page holds, where the chosen page lives, and how the page picker looks.

## Assumption built on

- **A page is a rank range.** Page `p` (1 to 10) lists every game whose `bgg_rank` is from `(p - 1) * 100 + 1` to `p * 100`, ordered by `bgg_rank` then `id`. A page can hold fewer than 100 games (on 2026-12-18 the shelf had 945 games ranked 1 to 1000: 71 in ranks 1 to 100, 99 in ranks 901 to 1000). A page with no games shows a short empty message for that range.
- **The page lives in the URL** as `?page=N`. A missing, unknown, or out of range value means page 1. Choosing a page adds a history entry (`history.pushState`), so Back and Forward move between pages, a refresh stays on the page, and a shared link opens that page. Opening a game and coming Back still returns to the same scroll position on that page (the `sessionStorage` save of spec 0024 AC-8, now per page).
- **The picker is Option 1, "Rank grid"** from the design board [Top 1000 pagination options](https://claude.ai/artifact/ECaEr5u3MQwBVWHGEFmRJb) (Main artboard): ten chips above the list, each showing the page number and its rank range (`3` over `201–300`), five per row on a phone and ten in one row from `md` up. The current chip is filled with the primary color and carries `aria-current="page"`. Each chip is a real link (`?page=N`) at least 44px tall. Under the list, a "Next: ranks 301–400" button moves to the next page; page 10 shows the "every ranked game" line instead.
- **One read per page.** The list fetches a whole page at once (no scroll loading inside a page): a Server Action `loadTopPage(locale, page)` checks the language and that `page` is a whole number from 1 to 10, then calls a `"use cache"` read keyed by page, with the `games` cache profile and `GAMES_TAG`. The blocks of 50, the scroll observer, and the spinner are removed.
- The List and Grid picker (AC-5), the sheet links (AC-9), the states and the "Powered by BGG" credit (AC-10) stay as spec 0024 describes them. Changing page scrolls the list's top into view.

## Code area

- `src/lib/games/top-1000.ts`, `src/lib/games/top-1000-shared.ts`, `src/lib/games/top-1000-storage.ts` (and their tests)
- `src/components/top-1000/` (`actions.ts`, `top-games-list.tsx`, a new page picker component, tests)
- `messages/en.json`, `messages/zh.json` (`top1000` namespace)
- `e2e/` checks that cover the Top 1000 page

## Requirements

- `/top-1000?page=3` lists the games ranked 201 to 300, in rank then id order; `?page=abc`, `?page=0`, and `?page=11` show page 1.
- Ten page chips show page number and rank range; the current one is marked for screen readers; every chip is a link at least 44px tall.
- Picking a page loads that page with no full reload, updates the URL, and Back returns to the previous page.
- The Server Action refuses any page that is not a whole number from 1 to 10, and any unknown language, with no database read.
- Many visitors loading the same page cause one database read per 5 minutes; `revalidateGames()` refreshes every page.
- Opening a game from page 3 and coming Back shows page 3 at the same scroll position.

## Ratify

This decision was recorded by /develop, not deliberated. Run `/architect BGG Top 1000` to deliberate and ratify it, and fold it into spec 0024. Until then it stays flagged as an owed decision; it does not block marking the feature `done`.
