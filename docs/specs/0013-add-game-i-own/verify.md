# Verify: delete a game (amendment 2026-12-12) · spec 0013 · updated 2026-12-12
_Steps derived from spec 0013 acceptance criteria AC-32 to AC-38. `/check verify` runs these; `/test` locks the durable ones. Run on the local stack (`supabase start`, `.env.e2e`), never against the real project: a confirmed Delete really deletes._

## UI / manual
- [ ] Sign in as the super admin, open `/en/admin/review`: every row on "To review" and "Reviewed" shows a red outline "Delete" beside the review button → AC-32
- [ ] Open a game in the editor (tap its name): the footer shows "Delete" at the far left at 1280 px, and at the bottom at 360 px → AC-32
- [ ] Sign in as a plain admin: no Delete on any row, and none in the editor → AC-32
- [ ] Tap Delete on a game with 3 owners, 5 ratings, 2 comments, and a cover: the dialog reads "Delete {name} for good?", then "3 owners, 5 ratings, and 2 comments will go with it.", then the top picks line, then the cover line → AC-33
- [ ] Tap Delete on a game nobody owns, rated, or commented on, with no cover: the body reads "Nobody owns, rated, or commented on it." plus the top picks line, and no cover line → AC-33
- [ ] Cancel, Escape, and a tap outside each close the dialog, and the game is still listed → AC-33
- [ ] Confirm: the dialog closes, the row is gone, the shelf and home no longer show the game, and `/en/games/{id}` answers 404 → AC-34
- [ ] Open a sheet for that game from a shelf tab loaded before the delete: the sheet shows its not found state, no crash → AC-34
- [ ] After the delete, the cover file is in the `covers-trash` bucket and `cover_trash` has a row with the game id and the super admin as `trashed_by` → AC-35
- [ ] Point two games at one cover file (SQL), delete one: the file stays in `covers` and no `cover_trash` row is written → AC-35
- [ ] While a delete runs (throttle the network), the Delete button spins, Cancel is turned off, and Escape does nothing → AC-38
- [ ] Delete a game, then confirm Delete on the same game in a second tab opened before: the dialog closes and the list refreshes, no error → AC-38
- [ ] Force a failure (for example stop the local stack before confirming): the dialog stays open with "Could not delete. Try again."; reopen it and the message is gone → AC-38
- [ ] In the editor, change the name, then Delete and confirm: the editor closes with no "Discard your changes?" prompt and the row is gone → AC-32
- [ ] `/zh/admin/review`: the button reads 删除, the title 永久删除「…」？, and counts read like "1 位拥有者、1 个评分和 1 条评论将一并删除。" → AC-33, AC-38
- [ ] At 360 px the dialog and the row buttons fit with no sideways page scroll → AC-38

## Value sourcing
- [ ] A game whose only owner is disabled: the dialog counts "1 owner" (disabled owners count) → AC-33
- [ ] A game with no Chinese name on `/zh`: the title shows the English name → AC-33
- [ ] Add a rating in another tab after the Review page loaded: the dialog still shows the old count until the page refreshes (accepted) → AC-33
- [ ] The `delete_game` row in `admin_actions` has `admin_id` = the super admin and `details.old` = the full game row, also for a game the super admin added → AC-37

## Commands
- [ ] `supabase test db` → all files pass, including `15_delete_game.test.sql` and the changed `04_admin_tools.test.sql` → AC-34, AC-36, AC-37
- [ ] `pnpm test` → `delete-game.test.ts` passes (forbidden, notFound, error, shared path, failed trash, no cover) → AC-35, AC-36, AC-38
- [ ] `E2E_DELETE=1 pnpm test:e2e review-delete --workers=1` with no other dev server on port 3000, then `supabase db reset` → AC-32 to AC-35, AC-38
- [ ] Before `supabase db push`: `supabase migration list` shows only `20261212100000_super_admin_delete_game` pending → AC-36

## Acceptance criteria coverage
- AC-32: row and editor buttons, admin view, editor no prompt
- AC-33: counted body, nothing body, cover line, cancel, zh text, value sourcing rows
- AC-34: confirm, shelf and 404, open sheet, pgTAP cascades
- AC-35: recycle bin row and file, shared path
- AC-36: pgTAP refusals, Vitest forbidden, migration list
- AC-37: pgTAP log rules, admin log row
- AC-38: busy, already gone, failure and reopen, 360 px
