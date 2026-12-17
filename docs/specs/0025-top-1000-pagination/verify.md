# Verify: Top 1000 pagination · spec 0025 · updated 2026-12-18
_Steps derived from spec 0025 requirements (an Assumed spec; R1 to R8 below are its Requirements bullets, in order). `/check verify` runs these; `/test` locks the durable ones._

## UI / manual
- [ ] Open `/en/top-1000` → ten chips "1 / 1–100" to "10 / 901–1000", chip 1 filled; heading "Ranks 1–100", "Page 1 of 10" → R2
- [ ] Tap chip 3 → the address becomes `?page=3` with no full reload; heading "Ranks 201–300"; the first row is rank 201 or the lowest rank above it, rows in rank order → R1, R3
- [ ] Press Back → page 1 again; press Forward → page 3 again → R3
- [ ] Open `/en/top-1000?page=abc`, `?page=0`, and `?page=11` → each shows page 1 → R1
- [ ] Copy the link of chip 7 (right click, copy link) and open it in a new tab → page 7 opens → R1
- [ ] On page 3 scroll to about row 60, tap Shelf in the tab bar, press Back → page 3 at the same row, with no new page read → R6
- [ ] Page 1: only Next, in the right half. Page 5: Previous in the left half and Next in the right half. Page 10: only Previous in the left half, then "That is every ranked game on the shelf." → R7
- [ ] Page 10 at 360px and at 1280px: rank "1,000" sits fully left of its cover, no overlap → R8
- [ ] Open `/zh/top-1000?page=2` → chips and steps in Chinese ("按排名跳转", "上一页", "下一页", "第 101–200 名") → R2
- [ ] At 360px and 1280px, on pages 1, 5, 10: no sideways page scroll; each chip and step is at least 44px tall; step text stays on one line → R2, R7
- [ ] Switch to Grid on page 4, then pick page 5 → page 5 shows in Grid (the layout cookie carries over) → spec 0024 AC-5

## Commands
- [ ] `pnpm test` → `src/components/top-1000/actions.test.ts` passes: pages 0, 11, 2.5, NaN, -1, "3" and language "fr" are refused with no read → R4
- [ ] `pnpm test` → `src/lib/games/top-1000.test.ts` and `top-1000-storage.test.ts` pass (page parsing, rank ranges, per page save) → R1, R6
- [ ] Supabase dashboard, Logs, API: load page 3 twice within 5 minutes from two browsers → one `game_stats` read with `bgg_rank` between 201 and 300 → R5

## Value sourcing
- Page number: from `?page=` (vary it: missing, 1, 3, 10, abc, 11) → parseTopPage
- Rank range: derived from the page (page 3 → 201 to 300) → topPageRanks
- Rows: `game_stats.bgg_rank` within the range, order `bgg_rank`, `id` → getTopGamesPage

## Acceptance-criteria coverage
- R1 (`?page=` and fallback): steps 2, 4, 5 · R2 (chips): steps 1, 9, 10 · R3 (no reload, Back): steps 2, 3 · R4 (Action refuses): command 1 · R5 (one read per 5 minutes): command 3 · R6 (Back restore): step 6, command 2 · R7 (Previous and Next halves): steps 7, 10 · R8 (rank 1,000 clear of cover): step 8
