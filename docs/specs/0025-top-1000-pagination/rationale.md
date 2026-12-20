# 0025. Top 1000 pagination by rank range: rationale

## Context

The Top 1000 page (spec 0024) first loaded ranked games in blocks of 50 as you scrolled. To reach the games ranked in the 500s you had to scroll through about 450 rows first, and there was no way to share or return to a part of the list except the browser's own scroll position. Members asked for numbered pages, 100 per page, where page 1 to page 10 are easy to pick on a phone.

The data is uneven. On 2026-12-18 the shelf held 945 games with a BoardGameGeek rank from 1 to 1000: 71 in ranks 1 to 100 and 99 in ranks 901 to 1000. Ranks with no game on the shelf leave gaps, and ranks can tie. Any split into pages has to say what "page 1" means given those gaps.

The project runs Next.js 16 with Cache Components. A page that reads its query string on the server becomes dynamic (a function runs on every visit), while a page that does not can be prerendered and served from Vercel's CDN. Reads go through one `"use cache"` function per shape of data, tagged `GAMES_TAG` with a 5 minute life. A Server Action is a POST, which no CDN caches, so every call runs a function, and a function that has been idle can start cold. The project is on free tiers (Vercel Hobby, Supabase Free), so the cost of each request matters.

The page is public and mobile first; every target must be at least 44px, and all text comes in English and Chinese.

## Options considered

### What a page holds

**Option A: a rank range (chosen).** Page `p` is ranks `(p - 1) * 100 + 1` to `p * 100`.
- Pros: the chip labels ("201–300") are exactly true; a shared link always means the same ranks; each page is one simple range query.
- Cons: pages are uneven (71 to 99 games today); a range with no games is possible and needs its own message; ties can push a range past 100 rows.

**Option B: 100 games per page.** Page 1 is the first 100 ranked games, whatever their ranks.
- Pros: every page is full; no empty pages.
- Cons: page labels can't name a rank range without extra queries (page 1 is ranks 1 to about 135 today), and a page's ranks drift every time a game is added, so a shared link shows different games tomorrow.

### Where the page lives

**Option A: the address, `?page=N` (chosen).**
- Pros: links can be shared, refresh stays, Back and Forward move between pages, and the language switch keeps the page because it already carries the query string.
- Cons: the browser must read the address before it can draw the list, so the list waits on the client.

**Option B: browser storage only.**
- Pros: no address handling at all.
- Cons: a shared link always opens page 1, and Back can't move between pages.

### How a page reaches the browser

**Option 1: a static shell, then a cached Server Action per page (chosen, as built).** The prerendered page reads `?page=` in the browser and calls `loadTopPage`, which serves the page from one `"use cache"` read.
- Pros: already built and tested; the shell stays static on the CDN; the database sees one read per page per 5 minutes; no rework.
- Cons: every new page in a visit is a POST to a function, never cached by the CDN, so a cold start can delay the first pick; search engines see no rows; the rows always arrive after the shell (a skeleton shows first).

**Option 2: a prebuilt page per rank range.** `/top-1000/3` is prerendered for each of 10 ranges in both languages, like the shelf, with the rows in the HTML, refreshed by `revalidateGames()`.
- Pros: served straight from the CDN with no function and no cold start; rows readable by search engines; Back is the browser's normal navigation.
- Cons: about half a day of rework of a list that already works; the layout picker would have to switch List and Grid before paint without a flash; the address shape changes and `?page=` links need a redirect.

**Option 3: server render per request.** The server reads `?page=` and renders the rows each visit, inside Suspense.
- Pros: rows in the HTML for every page.
- Cons: a function on every visit, the shell can no longer be served from the CDN, and it costs more than either other option on free tiers.

### The page picker

From the design board [Top 1000 pagination options](https://claude.ai/artifact/ECaEr5u3MQwBVWHGEFmRJb): **Option 1, a rank grid** of ten chips (chosen), **Option 2, a rank scrubber** (a sticky line with ten stops; quick, but each stop is about 34px wide on a phone, under the 44px rule), and **Option 3, a thumb dock** with a page sheet (in reach while scrolling, but a far page takes two taps). The engineer chose the grid and asked for Previous and Next under the list, each in its own half.

## Rationale

**A page is a rank range** because the page is about BoardGameGeek's ranking, and people think in ranks ("show me the 500s"). Labels that are exactly true and links that stay stable matter more than full pages; the uneven counts (71 to 99 today) are the honest shape of the data, and an empty range gets a clear message rather than a disabled chip, so the ten chips never shift or disappear as the shelf grows.

**The page lives in `?page=`** so it behaves like any other site: shareable, refreshable, and reachable with Back and Forward. Reading it only in the browser keeps the shell static, which is also why every page shares one title and canonical address: per page metadata would need the server to read `?page=`, making every visit run a function, and the rows load in the browser anyway, so search engines would gain nothing from it.

**Delivery.** The recommendation in the design conversation was Option 2, prebuilt pages per range, because the forces in Context point there: free tier budgets, a mobile audience, and the cold start already seen on the game sheet's Server Action. The engineer chose to keep Option 1, the client fetch as built. That is a reasonable call: it works, it is tested, the database cost is already bounded by the 5 minute cache, and no slowness has been measured on this page yet. The tradeoff accepted consciously is that a page picked after a quiet spell can wait on a cold start, and search engines never see the rows. The Follow-up item sets a measured trigger (about 300ms on the first pick) for revisiting Option 2, so the decision is reopened by data, not by feel.

**Remembering pages for 5 minutes** removes the repeated request when someone goes back to a page they just saw, which is the most common move with Back, Forward, and Previous. Five minutes matches the server cache and the existing save, so the browser never shows something older than the server would. Warming a page before it is picked (on hover, or the next page after load) was declined: it would add requests on every visit for a gain only on the first pick of each page.

**Scrolling to the chips on a page change** keeps the new range heading and the first rows in view while showing where you are, without the extra scroll that jumping to the very top would cost.
