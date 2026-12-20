# Verify: Top 1000 pagination · spec 0025 · updated 2026-12-20
_Steps derived from spec 0025 acceptance criteria (ratified 2026-12-20). `/check verify` runs these; `/test` locks the durable ones._

## UI / manual
- [ ] Open `/en/top-1000` → ten chips "1 / 1–100" to "10 / 901–1000", chip 1 filled; heading "Ranks 1–100", "Page 1 of 10" → AC-3
- [ ] Tap chip 3 → the address becomes `?page=3` with no full reload; heading "Ranks 201–300"; the first row is rank 201 or the lowest rank above it, rows in rank order → AC-1, AC-4
- [ ] Press Back → page 1 again; press Forward → page 3 again → AC-4
- [ ] Open `/en/top-1000?page=abc`, `?page=0`, and `?page=11` → each shows page 1 → AC-2
- [ ] Copy the link of chip 7 (right click, copy link) and open it in a new tab → page 7 opens → AC-2
- [ ] On page 3 scroll to about row 60, tap Shelf in the tab bar, press Back → page 3 at the same row, with no new page read → AC-11
- [ ] Page 1: only Next, in the right half. Page 5: Previous in the left half and Next in the right half. Page 10: only Previous in the left half, then "That is every ranked game on the shelf." → AC-7
- [ ] Page 10 at 360px and at 1280px: rank "1,000" sits fully left of its cover, no overlap → AC-13
- [ ] Open `/zh/top-1000?page=2` → chips and steps in Chinese ("按排名跳转", "上一页", "下一页", "第 101–200 名") → AC-3
- [ ] At 360px and 1280px, on pages 1, 5, 10: no sideways page scroll; each chip and step is at least 44px tall; step text stays on one line → AC-15
- [ ] Switch to Grid on page 4, then pick page 5 → page 5 shows in Grid (the layout cookie carries over) → AC-6
- [ ] Go to page 3, then 4, then press Back within 5 minutes → page 3 shows at once with no skeleton and no `loadTopPage` request in DevTools Network → AC-10
- [ ] On page 3, switch language with the language menu → the Chinese page 3 shows (`?page=3` kept) → AC-4
- [ ] On page 3, tap chip 4, then press Back → the chips come to the top of the view; open a game sheet and press Back to close it → the view does not jump → AC-5

## Commands
- [ ] `pnpm test` → `src/components/top-1000/actions.test.ts` passes: pages 0, 11, 2.5, NaN, -1, "3" and language "fr" are refused with no read → AC-8
- [ ] `pnpm test` → `src/lib/games/top-1000.test.ts` and `top-1000-storage.test.ts` pass (page parsing, rank ranges, per page save) → AC-2, AC-11
- [ ] Supabase dashboard, Logs, API: load page 3 twice within 5 minutes from two browsers → one `game_stats` read with `bgg_rank` between 201 and 300 → AC-9

## Value sourcing
- Page number: from `?page=` (vary it: missing, 1, 3, 10, abc, 11) → parseTopPage
- Rank range: derived from the page (page 3 → 201 to 300) → topPageRanks
- Rows: `game_stats.bgg_rank` within the range, order `bgg_rank`, `id` → getTopGamesPage

## Acceptance-criteria coverage
- AC-1: step 2, command 2 · AC-2: steps 4, 5, command 2 · AC-3: steps 1, 9 · AC-4: steps 2, 3, 13 · AC-5: step 14 · AC-6: step 11 · AC-7: step 7 · AC-8: command 1 · AC-9: command 3 · AC-10: step 12 · AC-11: step 6, command 2 · AC-12: not yet stepped (force a failed read and an empty range in a local database) · AC-13: step 8 · AC-14: step 9 · AC-15: step 10
