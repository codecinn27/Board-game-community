# 0013. Add a game I own, ownership toggle, and admin review

**Date**: 2026-11-19
**Status**: Accepted

## Update: 2026-12-22

- Amendment (edit reviewed games and quick owners): the Reviewed tab now opens the same editor as To review, and a save keeps the game reviewed (AC-48 to AC-51). Every row on both tabs also gets owner chips with an "Add owner" search list, saved at once (AC-52 to AC-57, build steps 35 to 44).
- This changes AC-16, AC-19, and AC-20: a reviewed game can be edited without "Mark as not reviewed", "Save and looks right" shows only on To review, and the `alreadyReviewed` refusal is gone.
- Migration: `admin_update_game` no longer returns `reviewed` and never restamps a reviewed game; new function `admin_change_game_owner` adds or removes one owner and writes a `game_edits` row.
- Both tabs now read the editor lists (members and the three tag lists), shared through one provider.

## Update: 2026-12-16

- Two games may share a Chinese name (migration `20261216090000_shared_name_zh.sql`): the unique index is gone, and only the English name (and BGG id) must be unique. AC-20 now clashes on the English name only.

## Update: 2026-12-15

- Amendment (Take photo): on a phone or tablet, the cover field on `/games/new` offers "Take photo", which opens the device camera (the back one), beside "Choose file" for the gallery. Desktops show only "Choose file" (AC-46, AC-47, build steps 33 and 34).

## Update: 2026-12-12

- Amendment (tags on the Add form): the manual form at `/games/new` gets three optional groups, game feel, game theme, and game mechanics, saved with the new game (AC-26 to AC-31, build steps 17 to 22).
- `add_game` gains three optional slug lists and writes the links in the same transaction. A new private helper does the link writes, so members still cannot write the link tables over the API (spec 0014 AC-7 stays true).
- The ticking chips are the review editor's `ChoiceGroup`, moved to `src/components/games/` and shared. The three lists are read by one shared `getChoiceLists()` that the review editor also uses.
- Amendment (delete a game): the super admin gets a Delete button on both Review tabs and in the review editor's footer, with a confirm dialog that names the game and counts what goes with it (AC-32 to AC-38, build steps 23 to 28).
- The database delete rule on `games` narrows from any active admin to the active super admin only. Every game delete is now logged in `admin_actions`, even one the super admin added.
- The deleted game's cover goes to the existing 30 day recycle bin (`covers-trash`), never deleted at once. Tracked under scope feature 19 (Admin tools).
- Amendment (search on Review): both Review tabs get the shelf's search box and Filters button, limited to the game name, the player count, and mechanics (AC-39 to AC-45, build steps 29 to 32). Same matching rules as the shelf (spec 0021).
- Unlike the shelf, the search runs on the server over the whole tab (the list is paged), and the address is the truth. Panel picks apply when the panel closes. Also tracked under scope feature 19.

## Summary

Members get an Add page (`/games/new`, the Add tab) that searches the games already on the shelf first, so they mark "I own this" on the existing record instead of creating a copy; only when nothing matches do they fill a short form, with an optional cover picture that the browser shrinks to under 150 KB. The game sheet's "I own this" button starts working: one tap adds you as an owner, one tap removes you, with a short Undo. Every new game goes live at once but starts unreviewed, and a new admin only Review tab lists those games so you can check their details and mark them "Looks right". A unique name rule in the database keeps each game stored once, even when two members save at the same moment.

**Amendment 2026-11-24 (review editing)**: on the "To review" tab the admin can open any game (tap its cover, title, or description) and fix everything before approving it: name and description in English and Chinese, cover picture, players, play time, categories, and owners. "Looks right" on the card still approves at once with no editor. (Changed 2026-12-22: a reviewed game can be edited too, see the amendment below.) Every edit is written to an edit history table, and a replaced or removed cover goes to a 30 day recycle bin before it is deleted for good. This replaces the earlier plan to defer editing to feature 19 (AC-16 to AC-25, build steps 10 to 16).

**Amendment 2026-12-12 (tags on the Add form)**: when a member adds a game by hand, the form now also offers the three fixed tag groups from spec 0014: game feel, game theme, and game mechanics. All three are optional and a member can tick as many as fit. The ticks are saved with the game in the same step that creates it, so the game page shows its chips at once and the admin sees the member's picks, already filled in, when reviewing (AC-26 to AC-31, build steps 17 to 22).

**Amendment 2026-12-12 (delete a game)**: the super admin can delete a junk or duplicate game straight from the Review page, on either tab. A Delete button beside the review button opens a dialog that names the game and says what goes with it (its owners, ratings, and comments, counted), and nothing happens until you confirm. The game row is deleted, everything that points at it goes with it, and its cover moves to the 30 day recycle bin, so a mistake can still be undone by hand from the admin log and the bin. Only the super admin can do this; the database enforces it, so plain admins lose the delete power they had over the API (AC-32 to AC-38, build steps 23 to 28).

**Amendment 2026-12-22 (edit reviewed games, quick owners)**: you no longer have to pull a reviewed game back to To review just to fix a typo. On the Reviewed tab, tap the cover, name, or description and the same editor opens; "Save" keeps the game reviewed and logs the change. Every row on both tabs also shows its owners as chips with a small x, and an "Add owner" button opens a searchable list of active members. One tap saves, with no editor and no extra step.

**Amendment 2026-12-12 (search on Review)**: as the review list grows, finding one game means scrolling and pressing Show more. Both Review tabs now get the shelf's search box and Filters button, cut down to what an admin looks for: the game name (English or Chinese), the player count, and mechanics. They match exactly as the shelf does, but over the whole tab, not just the rows already loaded, and the search lives in the address so a reload or a shared link shows the same list (AC-39 to AC-45, build steps 29 to 32).

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Requirements

**User stories**:
- As a member, I want to search the shelf for a game before adding it, so that I mark the existing record as mine instead of making a duplicate.
- As a member, I want to add a game nobody has entered yet, with its details and a cover picture, so that the community can see I own it.
- As a member, I want to add or remove myself as an owner from the game sheet, so that the shelf stays true when I buy or give away a game.
- As a visitor, I want "I own this" to take me to sign in and back, so that I can join and mark the game without searching again.
- As the admin, I want a list of games members added that I have not checked yet, so that I can catch wrong details early.
- As the admin, I want to open a game in the review list and fix its name, description (English and Chinese), cover, players, play time, categories, and owners, so that I approve only correct data.
- As the admin, I want every edit and every replaced cover kept for a while, so that I can find out what changed and undo a mistake.
- As the super admin, I want to delete a junk or duplicate game from the Review page, cover and all, after seeing what goes with it, so that the shelf stays clean without opening the Supabase dashboard.

**Acceptance criteria**:
- **AC-1**: The Add tab is turned on for members and admins and opens `/{locale}/games/new`. A signed out visitor who opens that path is sent to `/{locale}/sign-in?next=/games/new` and comes back to it after signing in. `/games/new` never answers the game 404 (the proxy rewrite skips it).
- **AC-2**: On the Add page, typing in the search box (after a 250 ms pause, once the trimmed text is not blank) shows up to 10 games whose `name_normalized` contains the typed text normalized the same way (in the database only; text that is only spaces and punctuation returns no results). An exact match comes first, then names that start with the text, then the rest in `name_normalized` order. An answer for text the box no longer holds is dropped. Chinese names match by their characters. Each result shows its cover tile, its name, and its owners' display names ("Owned by Arif and Jun"; more than 3 shows "Owned by Arif, Jun and 3 others"), or "Nobody owns this yet". An empty box shows no results.
- **AC-3**: Each search result has "I own this". One tap adds the viewer as an owner without leaving the page; the result then reads "You own this" and the viewer's display name joins its owner names. A result the viewer already owns shows "You own this" from the start. Each result also links to its game page, and a sheet for that game opened later in the same visit shows the new owner.
- **AC-4**: Below the results, "Not here? Add it yourself" opens the manual form with the search text (trimmed) as the name. Fields: name (required, 1 to 200 characters after trimming, and at least one character that is not a space or punctuation), players min and max (optional whole numbers 1 to 99, min not above max), play time min and max in minutes (optional whole numbers 1 to 1440, min not above max), description (optional, trimmed, up to 4000 characters, blank stored as null), cover picture (optional). A field that breaks a rule shows its message next to it, nothing is saved, and every field keeps what was typed.
- **AC-5**: Saving a valid new game creates exactly one `games` row (`source_kind` `manual`, `added_by` the viewer, `reviewed_at` null) and one `game_owners` row for the viewer, in one transaction. The member lands on `/{locale}/games/{id}` and sees themselves as the owner. Home and shelf show the game on the next view, not after the 5 minute cache life.
- **AC-6**: When the name matches an existing game exactly (same `name_normalized`), nothing is saved. The form shows that game with its owners and "I own this" (or "You own this"). The same answer comes back when two members save the same new name at the same moment: the database refuses the second, and that member sees the existing game.
- **AC-7**: A chosen cover picture is shrunk in the browser to at most 600 px wide, saved as WebP (JPEG when the browser cannot write WebP), and kept under 150 KB (153600 bytes). Its main colour is saved as `cover_tint` (`#rrggbb`, lowercase). The server checks the file again (real WebP or JPEG bytes, at most 153600 bytes) before storing it in the `covers` bucket. The cover then shows on the game page, sheet, shelf, and home. With no picture, `cover_path` and `cover_tint` stay null and the game shows the neutral tint tile.
- **AC-8**: A picture the browser cannot read, a file over 15 MB, or one that cannot get under 150 KB shows a message at the cover field; the rest of the form is kept. If storing the picture or saving the game fails, nothing is left behind (no game row, no owner row, no file in the bucket); the form keeps everything typed and says what to try. If the game is saved but setting its cover then fails, the game is kept without a cover, the file is removed, and the member lands on the game page as usual (the game may already have other owners by then, so it is never deleted).
- **AC-9**: On the game sheet (modal and page), a member who does not own the game sees "I own this"; one tap adds them. A member who owns it sees "You own this"; one tap removes them, and the dock shows "Removed" with Undo for 5 seconds; Undo adds them back. After each change the open sheet's owner list and owner count update, and shelf and home show the change on their next view.
- **AC-10**: A signed out visitor's "I own this" is a link to `/{locale}/sign-in?next=/games/{id}`. A disabled (read only) member sees the button turned off with the read only note, and the Add page shows the read only message instead of the search. Tapping add twice, or removing a game you no longer own, is harmless: the end state is the same and no error shows.
- **AC-11**: When the last owner removes themselves, the game stays: it still shows on shelf and home with 0 owners, and its page still opens.
- **AC-12**: `games` gains `reviewed_at` and `reviewed_by`. The migration marks every existing game reviewed; `supabase/seed.sql` and the SQL `pnpm seed:games` writes mark their games reviewed; a game a member or an admin adds through the app starts unreviewed (the same rule for everyone). Among app users, only an active admin can change these two columns (SQL as postgres and the secret key still can). Members and visitors see nothing about review anywhere in the UI.
- **AC-13**: A Review tab (`/{locale}/admin/review`) shows in the bottom bar and the desktop header only for active admins, with no count badge. Anyone else who opens that path, guest or member, gets the not found page.
- **AC-14**: The Review page has two tabs. "To review" lists unreviewed games, oldest added first. "Reviewed" lists reviewed games, latest reviewed first. Each row shows the cover tile, name, players, play time, description, who added it and when, and a link to the game page; Reviewed rows also show who reviewed it and when. "Looks right" moves a game to Reviewed (stamps `reviewed_at` and `reviewed_by`); "Mark as not reviewed" moves it back (clears both). Each tab shows 30 rows, with "Show more" for the next 30, and its own empty state ("All games are reviewed", "Nothing reviewed yet").
- **AC-15**: Every new piece of text exists in English and Chinese. `/games/new` and `/admin/review` set `alternates: await getAlternates(...)` and `robots: { index: false }`. Both pages and the dock work at 360 px wide with no sideways page scroll, and the five tab bottom bar fits at 360 px for admins.

**Acceptance criteria, review editing (amendment)**:
- **AC-16**: On the "To review" tab, the cover, the name, and the description of a row are each a button (min 44 px target) that opens the editor in a modal: a bottom sheet at 360 px, a centered dialog at 1280 px. "Looks right" on the card still marks the game reviewed at once, without opening the editor, and without saving anything else. (Changed 2026-12-22 by AC-48: the "Reviewed" tab opens the editor too, and "Mark as not reviewed" is no longer needed to edit.)
- **AC-17**: The editor has these fields, filled with the saved values: name (English, required, same rules as AC-4), name (Chinese, optional, 1 to 200 characters after trimming, blank stored as null), description (English and Chinese, each optional, up to 4000 characters, blank stored as null), players min and max, play time min and max (same rules as AC-4), categories (any number, picked from the list), owners (any number of active members, picked from a member list with the current owners ticked), and cover (AC-18). English and Chinese text sit side by side in two tabs ("English", "中文") inside the editor; a field error switches to the tab that holds it.
- **AC-18**: The cover field shows the current picture with "Replace" and "Remove". A new picture goes through the same browser pipeline as AC-7 (600 px, WebP or JPEG, under 150 KB, tint saved); the server checks it again as in AC-7. "Remove" clears `cover_path` and `cover_tint` and the game shows the tint tile. Nothing changes until Save.
- **AC-19**: The editor has "Save", "Save and looks right", and "Cancel". "Save" writes every change in one transaction and keeps the game in "To review" (the row shows the new values after the page refreshes). "Save and looks right" does the same and marks the game reviewed in the same transaction (the game moves to "Reviewed"); it shows only for a game that is still in "To review" (AC-49). Closing a modal with unsaved changes asks first. A field that breaks a rule shows its message next to it, nothing is saved, and every field keeps what was typed (same hand built `onSubmit` rule as the add form). Saving with no change closes the modal and writes no history row.
- **AC-20**: A name that clashes with another game (same `name_normalized`) saves nothing and shows a message naming the other game. (Changed 2026-12-22 by AC-50: a game marked reviewed from another tab while the editor was open now saves normally and stays reviewed; the "already reviewed" refusal is gone.) Only an active admin can save; anyone else is refused with `42501`.
- **AC-21**: Every successful save writes one `game_edits` row: the game id and its name at that moment, the editor (`auth.uid()`), the time, the list of changed fields, and the full before and after values of those fields (including cover path, category ids, and owner ids). Rows are readable only by admins, never changed or deleted by the app, and survive the game being deleted. The edit and its history row are written in the same transaction, so there is never one without the other.
- **AC-22**: When a save replaces or removes a cover, the old file is moved from the public `covers` bucket to the private `covers-trash` bucket and recorded in `cover_trash` (path, game id, trashed at, trashed by). A file nobody points to is never left public. If the new cover upload fails or the save fails, the new file is removed, the old cover stays, and nothing is trashed. If moving the old file fails after a successful save, the save stands, the error is logged, and the old file stays in `covers` (harmless orphan).
- **AC-23**: A daily job deletes trashed covers older than 30 days: it removes the file through the Storage API and then the `cover_trash` row. A failure on one file keeps its row so the next run retries. Within 30 days an admin can restore a cover by moving the file back and setting `cover_path` in the Supabase dashboard (no UI).
- **AC-24**: Games get optional `name_zh` and `description_zh`. On `/zh` pages (home, shelf, sheet, game page, Add search, Review) the Chinese text is shown when it exists, otherwise the English text; on `/en` pages the English text is always shown. `search_games` matches the English or the Chinese name. A game with no Chinese text behaves exactly as before.
- **AC-25**: Categories live in a `categories` table (slug, English label, Chinese label) with a `game_categories` link table. Everyone can read them; only an active admin can add or change them. The editor can add a new category (English and Chinese label required) and pick it at once. Migration seeds a starter list (Strategy, Party, Family, Co-op, Card, Dice, Deduction, Abstract, Thematic, War). Showing categories on the public shelf, home, or sheet is out of scope here (follow-up). **Replaced by spec [0014](../0014-category-groups.md)**: three fixed groups (feel, theme, mechanics), no add form.

**Tags on the Add form (amendment 2026-12-12)**:
- **AC-26**: The manual form (AC-4) shows three optional groups between the description and the cover: "Game feel (optional)", "Game theme (optional)", and "Game mechanics (optional)" (Chinese adds "（可选）"). Each is a `fieldset` with a `legend` holding the choices from spec 0014 as tick chips in `position` order, labelled in the page language; a mechanic shows its description as a hint under its label. Nothing is ticked at the start, zero ticks is allowed, and there is no upper limit. It is the same `ChoiceGroup` the review editor uses, so the two look and behave alike.
- **AC-27**: Saving a valid new game (AC-5) also writes one link row for every tick, in the same transaction as the `games` and `game_owners` rows. The game page and sheet show the chips (spec 0014 AC-11) as soon as the member lands there; home and shelf follow the existing `revalidateGames()` rule. A failed save writes no links. When the name already exists (AC-6), nothing is saved and every tick stays on the form.
- **AC-28**: The browser sends each tick as the choice's `slug`; the server passes them to `add_game` as three lists. A slug that is not in its group makes `add_game` raise `23503` and write nothing (no game, no owner, no links, no file). The action answers `error` for it, never the name message. Repeating a slug is harmless (it is stored once). A list the form does not send counts as empty.
- **AC-29**: Members still cannot write the link tables themselves (spec 0014 AC-7 holds). Only the private helper `private.link_game_tags` writes them for a member, and only for a game that member added (`games.added_by = auth.uid()`) and that is still unreviewed. A guest, another member, or a call for a reviewed game writes nothing and gets `42501`.
- **AC-30**: The admin's review editor opens a member added game with the member's ticks already filled in, and editing them follows spec 0014 AC-5. The member's ticks are not written to `game_edits` (a new game is not an edit).
- **AC-31**: The three lists load with the Add page, as a read the member's own session can do. If that read fails, the failure is logged and the form shows without the three groups; name, players, time, description, and cover still save. At 360 px the groups wrap with no sideways page scroll. Every new text exists in English and Chinese.

**Delete a game (amendment 2026-12-12)**:
- **AC-32**: On both Review tabs ("To review" and "Reviewed"), every row shows a "Delete" button (outline, destructive colour, at least 44 px tall) beside "Looks right" or "Mark as not reviewed", only when the viewer is the active super admin. The review editor (AC-16, "To review" only) also shows a red "Delete" at the left of its footer for the super admin, opening the same confirm dialog; a successful delete there closes the editor without the unsaved changes prompt (the confirm already asked) and refreshes the list. An admin sees the Review page and the editor exactly as before, with no Delete button. Members and guests still get the not found page (AC-13). Delete appears nowhere else (not on the game sheet, game page, shelf, or home).
- **AC-33**: Tapping Delete opens a confirm dialog (the community page's `ConfirmDialog`, danger style) and changes nothing yet. Its title is "Delete {name} for good?" with the name in the page language (`localized`). Its body says what goes with the game: the counts of owners, ratings, and comments that are above zero, joined in the page language ("3 owners, 5 ratings and 2 comments will go with it."), or "Nobody owns, rated, or commented on it." when all three are zero; then "Its top picks, wishlist entries, and tags go too." and, only when the game has a cover, "The cover goes to the recycle bin for 30 days." Buttons: "Cancel" and a red "Delete". Cancel, Escape, or closing the dialog changes nothing.
- **AC-34**: Confirming deletes the `games` row. The database cascades remove its owners, ratings, comments, top picks, wishlist entries, feel, theme, and mechanic links, and any batch submission email. Its `game_edits` and `cover_trash` rows stay (they have no foreign key). The dialog closes and the row is gone after the page refreshes. Home and shelf drop the game on their next view (`revalidateGames()`), and `/{locale}/games/{id}` answers the 404 page. A game is deletable whatever its owners, ratings, or comments; nothing blocks it.
- **AC-35**: When the deleted game had a `cover_path` and no other game points at the same path, the file moves from `covers` to the private `covers-trash` bucket with a `cover_trash` row (`path`, `game_id` = the deleted id, `trashed_by` = the super admin), exactly as AC-22 does, and the daily purge deletes it after 30 days (AC-23). If moving the file fails, the delete stands, the error is logged, and the file stays in `covers` (a harmless orphan). A game with no cover moves nothing. A path still used by another game is left alone.
- **AC-36**: Only the active super admin can delete a game, and the database enforces it: the delete policy on `games` uses `private.is_super_admin()` instead of `private.is_admin()`. An admin, a member, a guest, or a disabled super admin who deletes through the API removes nothing (row level security matches no row, so it is not an error). The Server Action answers `forbidden` to anyone but the active super admin before it touches the database.
- **AC-37**: Every game the super admin deletes writes exactly one `admin_actions` row (`action` `delete_game`, the full old row in `details`), including a game the super admin added themselves. Cascaded comment deletes still write none (AC-13 of spec 0002). Every other log rule stays as it is (an admin updating their own game is still not logged).
- **AC-38**: While the delete runs, the dialog's Delete button is turned off with a spinner, so a double tap sends one request, and the dialog cannot be closed (Cancel is turned off, and Escape and a tap outside do nothing) until the answer comes back. Reopening the dialog clears any earlier error. A game that is already gone (deleted from another tab) counts as done: the dialog closes and the list refreshes, with no error. Any other failure keeps the dialog open with "Could not delete. Try again." and the game stays as it was. Every new text exists in English and Chinese, and the dialog fits at 360 px with no sideways page scroll.
- **AC-39**: On both Review tabs, above the list (below the AI prompt on "To review"), sit a search box ("Search by name", with the search icon) and a "Filters" button, looking like the shelf's (48 px tall, the same styles). They show whenever the tab has games or a search or filter is active. A tab with no games and nothing picked keeps its old empty message ("All games are reviewed", "Nothing reviewed yet") with no search box.
- **AC-40**: A game shows when it passes all three together, by the shelf's own rules (spec 0021): its English or Chinese name contains the search text, ignoring case, spaces, punctuation, and full width forms; its player range overlaps the picked range (a game with either count missing drops out once players are picked); and it has any of the picked mechanics. The match covers every game on the open tab, not only the rows loaded so far. The list keeps its order (oldest first on "To review", latest reviewed first on "Reviewed"), and Show more pages through the matches 30 at a time.
- **AC-41**: The Filters button opens the shelf's filters panel (a bottom sheet on phones, a side panel from `md`) with only two groups: "Players", a two thumb slider from 1 to 20 (the whole slider is no filter, as on the shelf), and "Mechanics", a chip per mechanic in position order, named in the page language. Picks in the panel apply when it closes, by "Show games", the close button, Escape, or a tap outside, in one reload of the list. The button reads "Filters · N" with N picks (the player range counts 1, each mechanic 1; the search text counts nothing).
- **AC-42**: The address holds the picks with the shelf's names: `q` (up to 100 characters), `players` (`3-5`), and `mechanic` (comma separated slugs). Reloading or opening a shared link shows the same list; unknown slugs and invalid values are ignored. Typing writes `q` after a 300 ms pause, on Enter, or on leaving the box, replacing the history entry (Back does not step through searches). Any change of picks starts again from the first 30 rows. The two tab links keep the search and filters.
- **AC-43**: Under the search box, each pick is a chip with an × that removes it at once ("Remove {label}"), followed by "Clear all" (also shown when only text is searched). While a search or filter is active, a status line reads "N games match". When nothing matches, the shelf's empty state shows "No games match", "Try fewer filters or a shorter name. Only this list is searched.", and a "Clear all" button.
- **AC-44**: While the list reloads it dims and is marked busy, and the text in the box is never replaced by a slower answer to an earlier search. Editing, "Looks right", "Mark as not reviewed", and Delete work on a filtered list as before, and the search and filters stay after they refresh the page.
- **AC-45**: Every new text exists in English and Chinese, and the search, chips, and panel fit at 360 px with no sideways page scroll. The AI tagging prompt is unchanged: it still lists every game to review, whatever is searched.

**Acceptance criteria, take photo (amendment 2026-12-15)**:
- **AC-46**: On a device whose main pointer is touch (`(pointer: coarse)`), the cover field on `/games/new` shows two buttons: "Take photo" (`Camera` icon, primary style) first, then "Choose file" (`ImagePlus` icon). "Take photo" opens a second hidden file input with `accept="image/*"` and `capture="environment"`, so the phone opens its own camera app on the back camera; "Choose file" opens the existing input without `capture`, so the phone offers its gallery. On a fine pointer (a desktop or laptop) "Take photo" is hidden by CSS and only "Choose file" shows. Both buttons are at least 44px tall, are turned off while the form is busy or a picture is being shrunk, and keep the field's label, hint, and error wiring (the field's `label` still points at the "Choose file" input).
- **AC-47**: A photo taken with the camera goes through the same browser pipeline and checks as a chosen file (AC-7, AC-8): shrunk to at most 600px wide, WebP or JPEG under 150 KB, tint saved, the same messages on failure, and "Remove" clears it. Cancelling the camera changes nothing. The two button labels exist in English and Chinese, and the field fits at 360px with no sideways page scroll.

**Acceptance criteria, edit reviewed games and quick owners (amendment 2026-12-22)**:
- **AC-48**: On the "Reviewed" tab, the cover, the name, and the description of a row open the review editor, exactly as on "To review" (AC-16 to AC-18, AC-21, AC-22 all hold, the same bottom sheet at 360 px and centered dialog from `md` up). The name stops being a link to the game page; a "View game page" link sits under the facts, as on "To review". "Mark as not reviewed" and, for the super admin, "Delete" stay on the row. No step like "Mark as not reviewed" is needed first.
- **AC-49**: The editor of a game that is reviewed when it opens shows a line at the top, "This game stays reviewed after you save.", and the footer has only "Save" and "Cancel" (plus the super admin's "Delete", AC-32). "Save and looks right" is hidden. Closing with unsaved changes asks first (AC-19) and saving with no change closes without a call or a history row. The editor of a game in "To review" is unchanged.
- **AC-50**: A save never changes the review status by itself. "Save" on a reviewed game writes the changes and one `game_edits` row (AC-21) and leaves `reviewed_at` and `reviewed_by` as they were, so the row stays in "Reviewed" with the same reviewer and time. "Save and looks right" (To review only) still stamps the game reviewed. A `markReviewed` flag sent for a game that is already reviewed is ignored, so a reviewer's name and time are never overwritten. A game marked reviewed (or back to not reviewed) in another tab while the editor was open saves normally and keeps whatever status it has at save time.
- **AC-51**: The database accepts the save of a reviewed game: `admin_update_game` no longer answers `reviewed`, and `saveGame` no longer answers `alreadyReviewed` (the result, its message `review.editor.problem.alreadyReviewed`, and the stale row refresh for it are removed). Name clashes, cover rules, the one transaction, and the 42501 refusal for non admins stay as in AC-19 to AC-22.
- **AC-52**: Every row on both tabs shows its owners under the description, above the action buttons: one chip per owner with the member's name and an "x" button (`aria-label` "Remove {name} as owner"), then an "Add owner" button (`UserPlus` icon). A game with no owners shows "No owners yet" beside the button. An owner who is a read only member shows a small "Read only" tag on the chip. Chips wrap at 360 px with no sideways page scroll; every chip's x and the Add button are at least 44 px tall. A tap in the owner area never opens the editor (it sits outside the clickable top block).
- **AC-53**: "Add owner" opens a dialog (bottom sheet at 360 px, centered from `md`, the editor's own pattern) titled "Add an owner" with a search box and a list of the active members who do not own this game yet, each a button of at least 44 px. The search keeps members whose display name contains the typed text, ignoring case, spaces, punctuation, and full width forms (the same folding the shelf search uses). With nothing typed the whole list shows; with no match it says "No member matches"; when every active member already owns the game it says "Every active member already owns this game". Tapping a member adds that owner at once and closes the dialog. Read only members are not listed (AC-17).
- **AC-54**: Tapping an owner chip's x removes that owner at once, with no confirm step (adding back is one tap). Any owner can be removed, including a read only member and the last owner (a game with no owners is allowed, as the editor allows today).
- **AC-55**: Each quick change is one call to `admin_change_game_owner(p_game_id, p_member_id, p_add)`. It checks the caller is an active admin (else `42501`), locks the game row, and then: a missing game answers `notfound`; adding a member who is not an active member answers `inactive`; adding someone who already owns it or removing someone who does not answers `unchanged` and writes nothing; otherwise it inserts or deletes the one `game_owners` row and writes one `game_edits` row (`owner_ids`, before and after as sorted id arrays, `game_name` = the name at that moment, the editor = `auth.uid()`), in the same transaction, and answers `ok`. It never touches `reviewed_at` or `reviewed_by`. The existing owner insert trigger (`on_owner_added`) still runs. Removing an owner is allowed for a disabled member; only adding needs an active one.
- **AC-56**: While a quick change runs, the row's owner controls are turned off (the chip shows a spinner), so a double tap sends one call, and a second change waits for the first. `ok` and `unchanged` both refresh the row (`router.refresh()`); the action calls `revalidateGames()` on `ok`, so the shelf's owner counts follow. `notfound` (the game was deleted elsewhere), `inactive` ("This member is no longer active"), `forbidden`, and `error` show a `role="alert"` line under the chips, leave the chips as they were, and `notfound` also refreshes the page.
- **AC-57**: Both tabs read the editor lists (active members, feels, themes, mechanics) once per page view. The lists reach the rows through one provider, not as props repeated on every row. Every new text exists in English and Chinese, and the browser gets only the namespaces it needs. The row's quick owner dialog and the editor's owner tick list (AC-17) stay in step: a change made in either shows in the other after the page refreshes.

## Decision

**Chosen option**: Option 1: Search first page, Server Actions over small database functions, cover processed in the browser, admin review page in this feature.

Build the add flow as a search first page backed by three Postgres functions (`search_games`, `add_game`, `set_game_reviewed`) called through Server Actions with the member's own session; covers are shrunk and tinted in the browser and stored by the server with the secret key; a unique index on `name_normalized` enforces "stored once".

**Implementation skills**: `supabase` (`supabase/agent-skills`, `.claude/skills/supabase/`) · `supabase-postgres-best-practices` (`supabase/agent-skills`, `.claude/skills/supabase-postgres-best-practices/`) · `vercel-react-best-practices` (`vercel-labs/agent-skills`, `.claude/skills/vercel-react-best-practices/`) · `shadcn` (`shadcn-ui/ui`, `.claude/skills/shadcn/`)

**Calls made in this spec** (each with the runner up):
- Search runs in Postgres (`search_games` normalizes the query with the same expression as the generated column, so JavaScript and SQL can never disagree on punctuation). Runner up: send every game name to the browser and filter there; fine at 12 games, wrong once the shelf grows, and it duplicates the normalizing rule.
- `add_game` is `security invoker` (row level security still applies) and inserts the game and the owner in one statement. Runner up: two inserts from the action, which can leave a game with no owner when the second fails.
- Cover order: check for an exact name match first (`search_games`), then upload, then `add_game`, then set `cover_path` and `cover_tint` with the admin client. A failure before the game exists removes the file; a failure after keeps the game without a cover (never delete a game another member may already own). Upload before insert means the most likely failure (the upload) leaves nothing to undo. Runner up: a `security definer` function taking `cover_path`, one transaction but it bypasses row level security and must copy every check.
- The add form submits through `onSubmit` with `startTransition`, building the `FormData` by hand (the shrunk cover blob must be appended anyway), with controlled fields. React 19 resets uncontrolled fields after a `<form action>` finishes, which would lose the typing AC-4 and AC-8 promise to keep. Runner up: `useActionState` with `defaultValue` from the returned state; works for text but cannot restore a file input.
- Search stays a Server Action. Server Actions from one tab run one at a time, so a search can briefly delay an "I own this" tap; at a 250 ms debounce on a small shelf that is acceptable, and the client tags each request with its text and drops answers that no longer match the box. Runner up: a GET `route.ts` for search, which runs in parallel but adds a public facing route to protect.
- Sorting uses `name_normalized`, then `id`, so the order does not depend on the database collation.
- Tint is the average colour of the shrunk picture at 24 × 24, skipping see through, near white (all channels above 240), and near black (all below 16) pixels; if every pixel is skipped, use them all. Runner up: the biggest bucket of a colour histogram, more vivid but more code for little gain, since `coverTheme()` already adjusts lightness.
- Own state on the sheet comes from a small Server Action (`getOwnState`) called by the dock when it mounts, so the cached sheet data never reads cookies. Runner up: send owner ids with `SheetData` and the viewer id to the client; leaks member ids to every visitor and still needs the viewer id.
- Undo is an inline "Removed · Undo" message inside the dock for 5 seconds, no toast library. Runner up: shadcn `sonner`, a new dependency for one message.
- Validation is hand written in one shared pure module (`src/lib/games/new-game.ts`), like `src/lib/auth/validation.ts`. Runner up: add zod; not in the project, and the rules are few.
- The admin not found is `notFound()` from the page's loader under `Suspense`. Streaming may send status 200 with the not found UI; acceptable for a page nobody links to. Runner up: a role check in `src/proxy.ts`, which adds a database read to every request.
- Review lists page by 30 with `?tab=` and `?shown=` read inside the loader under `Suspense`.

**Calls made in the review editing amendment** (each with the runner up):
- One Postgres function `admin_update_game(...)`, `security invoker`, writes the game, its categories, its owners, the optional review stamp, and the `game_edits` row in one transaction; the Server Action calls it with the admin's session. Runner up: several table updates from the action; a failure between them leaves a half saved game and a history row that lies.
- Cover order on save: validate, upload the new file with the admin client, call `admin_update_game` with the new path, then move the old file to trash and insert `cover_trash`. A failure before the function succeeds removes the new file; a failure after keeps the save (see AC-22). Runner up: trash first; a later failure would leave a game pointing at a trashed file.
- The recycle bin is a private bucket `covers-trash` plus a `cover_trash` table, not a folder in the public `covers` bucket (a public bucket serves any file in it to anyone who knows the URL). The move uses the Storage API (`move` with `destinationBucket`). Runner up: a `trash/` prefix in `covers`; simpler, but the "deleted" picture stays publicly reachable.
- The daily cleanup is a Supabase Edge Function `purge-cover-trash` run by `pg_cron` through `pg_net`. Deleting `storage.objects` rows in SQL does not delete the stored file, so SQL alone cannot do it; the function uses the Storage API with the service key stored as an Edge Function secret. Runner up: a Vercel cron hitting a protected route; adds a public route and a `CRON_SECRET`. To check while building: `pg_cron` and `pg_net` are enabled on the real project. If they are not, fall back to the Vercel cron and record it here.
- History is a `game_edits` table written by the same function, not the generic admin log trigger, because the admin log cannot see categories, owners, or the cover move as one edit. Runner up: rely on the admin log alone. It records only the `games` row.
- Chinese text is two new nullable columns (`name_zh`, `description_zh`), not a translations table. Runner up: a `game_translations` table, built for a third language we do not plan. Display uses one pure helper `localized(text, textZh, locale)`; cached reads take `locale` as an argument so the cache keeps one entry per language.
- The Chinese name is not unique: a generated `name_zh_normalized` with a plain partial index (`where name_zh is not null`) serves the search.
- Categories: `categories` plus `game_categories` (many to many) with English and Chinese labels. Runner up: a free text tags column; spelling drifts and each tag would need two languages.
- Owners editing needs a new admin only policy on `game_owners` (insert and delete any row). Members still change only their own rows. The picker lists active members (`profiles.status = 'active'`), loaded by the Review loader with the admin's session.
- Decisions made while writing the migration (step 10): `game_stats` is rebuilt so public reads see `name_zh` and `description_zh` (it expands `g.*` at creation; it now also shows `reviewed_at` and `reviewed_by`). The history row is written by `private.write_game_edit` (`security definer`, checks `is_admin()`), so nobody, admin included, has insert on `game_edits` and history cannot be forged over the API. `search_games` gains `name_zh` and `exact_zh` (last two columns; `exact` stays English only) so the action can name the other game on a Chinese name clash without repeating the normalizing rule. `admin_update_game` refuses null category or owner lists (`22023`) so a client bug cannot wipe them; a new owner must be an active member, but a current owner may stay even when disabled. `pg_cron` and `pg_net` are available but not installed on the real project (checked 2026-11-24), so the cron schedule is a separate migration at step 15. `game_edits` and `cover_trash` keep `game_id` with no foreign key, so `05_merge_readiness.test.sql` skips them and lists `game_categories`.
- Decisions made while building the strands (step 14): `saveGame` treats a field the form does not send as "keep the saved value" (Chinese text, category and owner lists, cover), so a partial form can never wipe data. The old cover is trashed by inserting the `cover_trash` row first and then moving the file; if the move fails the row is removed again, and if the row cannot be written the file is left in `covers`. The unsaved changes prompt is an inline "Discard your changes?" panel inside the editor (not `window.confirm`). A current owner who is read only stays in the owners list, ticked and marked. `createCategory` returns the existing category (ticked for you) when the English label is taken, and retries once with a random slug tail on a slug clash. The editor builds its own cover field (`cover-field.tsx`) from `shrinkCover` instead of reusing `CoverPicker`, because it needs the keep, replace, and remove states.
- Decisions made while building the purge (step 15): `pg_cron` and `pg_net` are available on the real project (checked 2026-11-24, not yet installed), so the Edge Function plan stands and the Vercel cron fallback is not used. The migration `20261124110000_purge_cover_trash_cron.sql` enables both extensions and schedules the job at 03:17 UTC. The job sends the shared secret in an `x-purge-secret` header and the function runs with `verify_jwt = false`, because a public JWT would let anyone call it. The URL and the secret are read from Vault (`project_url`, `purge_secret`), never from a migration. The purge logic lives in `purge.ts` with no imports so Vitest runs it with a stubbed client. A row is deleted only if it is older than 30 days by its own `trashed_at`, whatever the list returned.
- Decisions made while building Chinese display and the browser checks (steps 16 and 9): the `ShelfGame` and `GameRow` types are unchanged; `rows.ts` picks the language (`localized`) while mapping, so `name` and `description` already hold the right text and every builder and component stays as it was. `getHomeData`, `getShelfData`, and `getGameDetail` take `locale` as an argument (the cache keeps one entry per language). Add search results carry `nameZh` and the component localizes with `useLocale()`, so `searchGames` needs no locale argument. The repeatable browser checks are `e2e/review-edit.spec.ts` and `e2e/add-game.spec.ts` (local stack only, both screen sizes). They leave edit history and admin log rows that cannot be deleted through the API, so run `supabase db reset` after them and before `supabase test db`. The site is light only, so there is no dark run. The 360 px check also found and fixed a sideways scroll on the manual Add form (the cover picker's file input had no `min-w-0`).
- The editor modal reuses `cover-picker.tsx`, `shrink-cover.ts`, and `src/lib/games/cover-image.ts` from the add flow, and shadcn `Dialog` (centered) with `Sheet`/drawer behavior at small widths via the existing shadcn components. Validation reuses `validateNewGame` rules, extended in `src/lib/games/edit-game.ts` with the Chinese fields (pure, Vitest).

**Calls made in the tags on the Add form amendment** (each with the runner up):
- `add_game` gets three new parameters, `p_feels`, `p_themes`, `p_mechanics` (`text[]`, each `default '{}'`), and the link writes happen in the same function call. The old six argument version is dropped in the same migration. Because the new ones have defaults, a still running old build that calls it with six arguments keeps working during a deploy. Runner up: a second function `add_game_tagged`; two functions that do almost the same thing.
- Slugs, not ids, cross the wire. A slug is stable, matches `batch_add_game` and the `game_edits` history (spec 0014 AC-5), and cannot be confused between groups. The form holds ids (what `ChoiceGroup` works with) and maps them to slugs when it builds the `FormData`. Runner up: ids; `ChoiceGroup` already uses them, but an id from the wrong group would link silently.
- The link writes go through a new `security definer` helper in the private schema, `private.link_game_tags(p_game_id bigint, p_feels text[], p_themes text[], p_mechanics text[])`, called by `add_game`. It checks the caller added the game and that it is unreviewed, then inserts the links by slug. `add_game` itself stays `security invoker`. This keeps the 0014 rule that only an admin can write the link tables over the API, and the private schema is not exposed, so the helper has no public door. Runner up: widen the link table insert policies to "the adder of an unreviewed game"; simpler SQL, but any member could then tag their own unreviewed game directly through the API, so the 0014 AC-7 text would no longer be true. Second runner up: make `add_game` itself `security definer`; it would then have to copy every check row level security does today (the reason 0013 rejected it for the cover).
- An unknown slug raises `23503` (not `22023`). `22023` already means "name has no letter or number" in `addGame`, and mixing them would show a name error for a tag problem. The action treats `23503` like any other database error.
- The three lists are read by one shared `getChoiceLists()` (feels, themes, mechanics in `position` order, with mechanic hints) in `src/lib/games/review.ts` beside the existing reader; `getEditorLists()` calls it and adds the members. The Add loader calls it through the member's own session, not cached, because the loader already reads the session on every view. Runner up: a new cached read with `GAMES_TAG`; faster, but the lists change only by migration and three tiny reads per page view is not a cost worth another cache entry.
- `ChoiceGroup` moves from `src/components/review/` to `src/components/games/choice-group.tsx` and stops reading its own `review.editor.groups.none` message: it takes an `emptyLabel` prop, so the Add form (whose messages are only the `addGame` namespace) can use it without sending review text to the browser. The Add form skips a group whose list is empty instead of showing "Nothing to pick".
- The groups sit open, in the order feel, theme, mechanics, between description and cover, with the hints shown (the engineer's call). The page grows by about 30 chips; accepted, since all three are optional and the form is a deliberate, rare action.
- No new `game_edits` row for a tagged new game (AC-30): history records changes to a game, and creation is already recorded by `added_by` and `created_at`.

**Calls made in the delete a game amendment** (the engineer chose: super admin only and enforced in the database, both tabs, the button on the row, the cover to the recycle bin, a dialog with counts, no block for owned games, log every delete, Review page only, seed games handled by a note; each call below has its runner up):
- The delete is one plain `delete` on `games` from the Server Action, with the super admin's own session, under row level security: `.from("games").delete().eq("id", gameId).select("id, cover_path").maybeSingle()`. The returned row gives the cover path to trash and tells a real delete (one row) apart from a game that is already gone (none). The cascades already exist and are checked by `05_merge_readiness.test.sql`. Runner up: a `security invoker` function `admin_delete_game` returning a status and the cover path; clearer error codes, but more SQL for one statement that the policy already guards.
- Delete first, then trash the cover. A failed move only leaves a harmless orphan in `covers`. Runner up: trash first; a delete that then fails would leave a live game pointing at a trashed file (the same reason AC-22 orders it this way).
- Before trashing, the action checks with the admin client that no other game has the same `cover_path`. Today every game has its own file, but `games-data.sql` and hand edits in the dashboard could point two games at one file, and one cheap read stops a live game losing its picture. Runner up: trust that paths are unique; there is no unique index to rely on.
- The database rule narrows to the super admin (`drop policy "admins delete any game"`, `create policy "super admin deletes any game" ... using ((select private.is_super_admin()))`). Delete is the one action the app cannot undo, and spec 0016 AC-13 already says the database enforces role rules. Runner up: hide the button from admins but keep the old policy; the rule would then live only in the UI.
- `private.log_admin_action()` is recreated so the "own row is not logged" skip no longer applies to `delete_game`. The logged old row is what you would restore a game from by hand, so it must never be missing. Runner up: keep the current rule; a super admin deleting a game they added would leave no trace.
- A new `checkSuperAdmin(supabase)` in `src/lib/auth/member-check.ts`, beside `checkAdmin`, with the same claims and `profiles` read; it returns `{ status: "superAdmin", id }`, `forbidden`, or `guest`. Spec 0016 already planned it ("add `checkSuperAdmin` if needed"). Runner up: widen `checkAdmin` to return the role; every existing caller would then have to ignore a field it does not need.
- The counts come with the review list: `getReviewQueue` adds `ratings(count), comments(count)` to its select (PostgREST embedded counts; both tables are public read), on both tabs. Owners are already on the row. Runner up: fetch counts when the dialog opens; one more action and a loading state inside the dialog for numbers that cost almost nothing to read up front.
- The dialog text is built on the server in `ReviewItem` (next-intl plurals and `format.list`) and passed to the client button as plain strings, so no new message namespace is sent to the browser. Runner up: send `review.delete` messages through `IntlClientProvider` and format in the browser; more bytes for the same text.
- Reuse `ConfirmDialog` from `src/components/community/confirm-dialog.tsx`, imported where it is, plus a new optional `error` prop (a `role="alert"` line above the buttons) for AC-38. Runner up: add shadcn `alert-dialog` through the CLI; a second confirm pattern in the app for the same job.
- Seeded games: running `supabase/games-data.sql` again adds a deleted seeded game back (it matches by name and inserts when missing). This is written down, not coded: if you delete a seeded game for good, also remove it from `data/games.json`. Runner up: a table of deleted names the seed skips; a new table and seed change for a rare manual step.

## Feature design

**Data model sketch** (one migration, `supabase/migrations/20261119090000_add_game.sql`):

| Table | Change | Rules |
|---|---|---|
| `games` | replace index `games_name_normalized_idx` with unique index `games_name_normalized_key` on `(name_normalized)` | The migration first fails with a clear message if two rows already share a `name_normalized` |
| `games` | add `reviewed_at timestamptz` null | null means not reviewed |
| `games` | add `reviewed_by uuid` null, constraint named `games_reviewed_by_fkey`, references `profiles(id)` on delete set null | check `reviewed_by is null or reviewed_at is not null` (a backfilled game is reviewed with no reviewer) |
| `games` | backfill `update public.games set reviewed_at = now()` | runs as postgres, so the guard and the admin log skip it; it also bumps `updated_at` (accepted, nothing reads it) |
| `game_owners` | no change | primary key (`game_id`, `member_id`) already makes adding twice impossible |

Other database changes in the same migration:
- `private.guard_game_update()`: add `reviewed_at` and `reviewed_by` to the columns a non admin may not change.
- `grant update (reviewed_at, reviewed_by) on public.games to authenticated` (the existing update policy plus the guard leave only admins able to use it). No insert grant: new rows always start null.
- `public.search_games(q text) returns table (id bigint, name text, cover_path text, cover_tint text, owner_names text[], mine boolean, exact boolean)`: `security invoker`, `stable`, `set search_path = ''`. Normalizes `q` with `regexp_replace(lower(q), '[[:punct:][:space:]]', '', 'g')`; returns nothing when that is empty; matches with `strpos(name_normalized, nq) > 0` (no `like`, so `%` and `_` are plain text); `exact` is `name_normalized = nq`; `mine` is whether `auth.uid()` owns it; `owner_names` sorted A to Z; `order by exact desc, (left(name_normalized, char_length(nq)) = nq) desc, name_normalized, id`; limit 10. Execute granted to `authenticated` only.
- `public.add_game(p_name text, p_players_min smallint, p_players_max smallint, p_play_time_min smallint, p_play_time_max smallint, p_description text) returns bigint`: `security invoker`, `set search_path = ''`. One statement: `with g as (insert into public.games (name, players_min, ..., source_kind) values (btrim(p_name), ..., 'manual') returning id) insert into public.game_owners (game_id) select id from g returning game_id`. Raises `22023` first when the name normalizes to an empty string. A name clash raises `23505`. Execute granted to `authenticated` only.
- `public.set_game_reviewed(p_game_id bigint, p_reviewed boolean) returns text`: `security invoker`. Raises `42501` unless `private.is_admin()`. Updates only a row whose state changes (`where id = p_game_id and reviewed_at is null` when marking, `is not null` when clearing), setting `reviewed_at = case when p_reviewed then now() end`, `reviewed_by = case when p_reviewed then auth.uid() end`. Returns `'ok'` when it changed a row or the game already had that state (a double tap keeps the first reviewer and time), `'notfound'` when no game has that id. The update bumps `updated_at` (accepted). Execute granted to `authenticated` only.
- Existing test `supabase/tests/database/01_foundation_thread.test.sql` lines 225 to 233 insert `Catan!` beside `Catan` and two spellings of 卡坦岛 and expect both to exist; rewrite them to expect `23505` on the second spelling while keeping the normalization checks.
- `game_stats` is not rebuilt: no public read needs the review columns.

**State transitions**:
- Game review: `unreviewed` (reviewed_at null) → `reviewed` (Looks right) → `unreviewed` (Mark as not reviewed). Admin only. Existing and seeded games start `reviewed`.
- Ownership (per member and game): `not owner` → `owner` (I own this) → `not owner` (You own this, or Undo after add). Both directions are idempotent.

**API surface** (Server Actions; all take `locale` as an argument, return plain data):

| Action (file) | Key inputs | Key outputs | Auth | Key errors |
|---|---|---|---|---|
| `searchGames` (`src/app/[locale]/games/new/actions.ts`) | `query: string` (req), `locale` | `{ status: "ok", results: { id, name, coverPath, coverTint, ownerNames, mine, exact }[] }` | member (session) | `guest` (session gone), `error` |
| `addGame` (same file) | `FormData`: `name` (req), `playersMin`, `playersMax`, `playTimeMin`, `playTimeMax`, `description`, `cover` (File, opt), `coverTint` (opt), `locale` | redirect to `/{locale}/games/{id}` on success | active member | `invalid` (field keys), `exists` (the existing game, shaped like a search result), `coverInvalid`, `uploadFailed`, `readOnly`, `guest`, `error` |
| `markOwned` (`src/components/game-sheet/own-actions.ts`, its own file beside `actions.tsx` because these return plain status data and are shared with the Add page) | `gameId: number`, `locale` | `{ status: "owned" }` | active member | `guest`, `readOnly`, `notFound` (FK `23503`), `error`; `23505` counts as `owned` |
| `unmarkOwned` (same file) | `gameId`, `locale` | `{ status: "notOwned" }` | active member | `guest`, `readOnly`, `error`; deleting nothing counts as `notOwned` |
| `getOwnState` (same file) | `gameId` | `{ status: "guest" \| "readOnly" \| "owned" \| "notOwned" }` | anyone | `error` (dock falls back to the guest link) |
| `markReviewed`, `markUnreviewed` (`src/app/[locale]/admin/review/actions.ts`) | `gameId`, `locale` | `{ status: "ok" }` | active admin | `notFound`, `forbidden` (`42501`), `error` |

Reads (only `get*` functions query, per `AGENTS.md`):
- `getReviewQueue(tab: "todo" | "done", shown: number)` in `src/lib/games/review.ts`: server client with the admin's session, not cached (admin only, must be live). Embeds both people with explicit hints (`adder:profiles!games_added_by_fkey(display_name)`, `reviewer:profiles!games_reviewed_by_fkey(display_name)`). Returns rows plus the total for "Show more". The loader clamps `?shown` to a multiple of 30 between 30 and 300 (else 30) and treats any `?tab` other than `done` as `todo`.
- `getViewer()` in `src/lib/auth/viewer.ts` gains `role` and `status` on the member kind (one `profiles` read by id), so the nav and the pages know admin and read only. A missing profile row counts as an active member, never an admin.
- After Looks right or Mark as not reviewed succeeds, the client calls `router.refresh()` (the page is not cached, so no tag to clear; public reads do not use these columns, so no `revalidateGames()`).

Pages and wiring:
- `src/app/[locale]/games/new/page.tsx`: static shell; the member check, read only check, and the client `AddGame` island sit under `Suspense`. Components in `src/components/add-game/` (`add-game.tsx`, `search-results.tsx`, `new-game-form.tsx`, `cover-picker.tsx`).
- `src/app/[locale]/admin/review/page.tsx` with a `ReviewLoader` under `Suspense` that calls `getViewer()` (not an active admin → `notFound()`), reads `?tab` and `?shown`, then `getReviewQueue`. Components in `src/components/review/`.
- `src/components/game-sheet/own-button.tsx` (client) replaces the disabled dock button in `sheet-view.tsx`; it gets its labels through `SheetData.dock` and the game id and path as props.
- `src/lib/app-shell/nav.ts`: `Viewer` becomes `"guest" | "member" | "admin"`; an item with `audience: "member"` shows for members and admins; `add` gets `enabled: true`; a new item `{ key: "review", href: "/admin/review", icon: "ShieldCheck", labelKey: "review", audience: "admin", raised: false, enabled: true }` sits between `add` and `me`.
- `src/proxy.ts`: the game path rewrite skips the id `new`. `src/lib/auth/guards.ts` `authRedirect`: a guest on `/games/new` goes to `/sign-in?next=/games/new`.
- After `addGame`, `markOwned`, and `unmarkOwned` succeed: `revalidateGames()`. `sheet-store.ts` gains `invalidateSheet(id)`, which drops that game's cached results in every language. After an own toggle the dock calls it and loads the sheet again (modal) or calls `router.refresh()` (page), so owners update (AC-9); the Add page calls it after "I own this" on a result (AC-3).

**Cover pipeline** (`src/components/add-game/cover-picker.tsx` in the browser, pure helpers in `src/lib/games/cover-image.ts`):
1. Accept `image/*`. Over 15 MB → `coverTooBig`. `createImageBitmap(file, { imageOrientation: "from-image" })`; a throw → `coverUnreadable`.
2. Draw at width `min(600, natural width)`, keeping the ratio, on a canvas. `toBlob("image/webp", q)` for q in 0.82, 0.72, 0.62, 0.52, 0.42; stop at the first blob at most 153600 bytes. If the blob type is not `image/webp`, run the same loop with `image/jpeg`. Still too big → repeat at width 480. Still too big → `coverTooDetailed`.
3. Tint: draw the bitmap at 24 × 24 and apply `pickTint(pixels)` (rule in Decision). Show a preview with the tint behind it.
4. On save, the form sends the blob as `cover` and the tint as `coverTint`.
5. Server (`addGame`), in this order: check the session and active status; `validateNewGame`; `search_games(name)` and return `exists` when a row has `exact`; check the cover (size ≤ 153600, first bytes `RIFF....WEBP` or `FF D8 FF`) and `coverTint` (`^#[0-9a-f]{6}$`, else drop the tint and keep the cover); upload with the admin client to `covers/{crypto.randomUUID()}.webp|.jpg`, `upsert: false`, matching `contentType`; `add_game` with the member's client (on any error remove the file; on `23505` look the game up again and return `exists`, or `error` if no exact row comes back); admin client `update games set cover_path, cover_tint where id` (on error remove the file and carry on without a cover); `revalidateGames()`; then `redirect()` to the game page, outside every try/catch, because `redirect()` works by throwing.

**Value sourcing**:

| Action | Value produced / displayed | Source |
|---|---|---|
| `searchGames` | matching games, order | `games.name_normalized` vs `q` normalized in `search_games` |
| `searchGames` | owner names | `profiles.display_name` via `game_owners`, sorted A to Z; first 3 shown, the rest as a count |
| result after "I own this" | viewer's name in the owners | `getViewer()` display name passed to the Add island as a prop, added to the list on the client |
| `searchGames` | "You own this" | `mine` = `game_owners` row for `auth.uid()` |
| `searchGames` | duplicate warning | `exact` = equal `name_normalized` |
| search result | cover tile | `cover_path` via `coverUrl()`, `cover_tint`, `CoverTile` |
| "Owned by A and B" | joined names | next-intl `format.list` in the viewer's locale |
| `addGame` | `added_by`, `member_id` | column defaults `auth.uid()`, checked by the insert policies |
| `addGame` | `source_kind` | constant `manual` in `add_game` |
| `addGame` | `reviewed_at`, `reviewed_by` | default null (no insert grant) |
| `addGame` | `cover_path` | server generated `{uuid}.webp` or `.jpg` |
| `addGame` | `cover_tint` | browser `pickTint`, checked on the server |
| `addGame` | existing game on clash | `search_games(name)` row where `exact` |
| `addGame` | redirect target | id returned by `add_game`, `locale` argument |
| dock | button state | `getOwnState`: claims (guest), `profiles.status` (read only), `game_owners` (owned) |
| dock | sign in link | `/{locale}/sign-in?next=/games/{id}`, through `safeNext()` |
| dock | owner list after a toggle | `loadGameSheet` again (modal) or `router.refresh()` (page) |
| Review tab visible | admin | `getViewer()`: `profiles.role = 'admin'` and `status = 'active'` |
| review row | added by and when | `profiles.display_name` of `added_by` (or "Unknown member" when null), `games.created_at` via `LocalTime` |
| review row | reviewed by and when | `profiles.display_name` of `reviewed_by` (or "Set at import" when null), `reviewed_at` via `LocalTime` |
| review list | total for Show more | `count: "exact"` on the same query |

**Key invariants**:
- A game name exists once: unique index on `games.name_normalized`.
- Every game a member adds has that member as an owner from the same transaction.
- `reviewed_by` set implies `reviewed_at` set; only an active admin changes either.
- Ownership is the presence of a `game_owners` row; add and remove are idempotent.
- No file in `covers` without a game pointing to it, from this flow (the action cleans up on failure).
- Components never query; reads stay in `get*` functions; client code never imports `@/lib/games/shelf`.

**Security model**:
- Guests: read games and owners (unchanged). Cannot call `search_games`, `add_game`, `set_game_reviewed` (the default privileges in migration 1 revoke execute on new functions, and only `authenticated` gets it back). `/games/new` redirects them; `/admin/review` is not found.
- Active members: search, add a game, add or remove only their own `game_owners` rows (existing policies). Cannot set `cover_tint` (no grant), `cover_path` (granted for update since migration 1, but the guard trigger refuses it for non admins), or `reviewed_*` (guard trigger).
- `reviewed_at` and `reviewed_by` (an admin's id) are readable by anyone through the existing table wide select grant on `games`. Accepted: profile ids are already public through `game_owners`, and nothing in the UI shows them.
- Disabled members: every write refused by `private.is_active_member()` in the policies; the UI shows the read only note.
- Active admins: everything members can, plus `set_game_reviewed`. Admin updates to games added by someone else land in the admin log (existing trigger); that is expected.
- The secret key is used only in `src/app/[locale]/games/new/actions.ts` (allowed: a file named `actions.ts`) for the cover upload, the cover columns, and cleanup, always after the action has checked the member's session and active status.
- No new personal data. Display names were already public.

**Review editing, data model sketch** (second migration, `supabase/migrations/20261124090000_review_edit.sql`):

| Table or object | Change | Rules |
|---|---|---|
| `games` | add `name_zh text`, `description_zh text` | `name_zh` 1 to 200 chars after trim; `description_zh` at most 4000; both null by default |
| `games` | add generated `name_zh_normalized`, unique partial index `where name_zh is not null` | same normalizing expression as `name_normalized` |
| `games` | grant `update (cover_tint, name_zh, description_zh)` to `authenticated`; guard trigger refuses non admin changes to `cover_tint`, `name_zh`, `description_zh` | admin only, like the other protected columns |
| `categories` | new: `id` identity, `slug` unique, `name_en`, `name_zh`, `created_at` | RLS: public read, active admin insert and update; seeded with the starter list |
| `game_categories` | new: `game_id` (fk cascade), `category_id` (fk cascade), primary key both | RLS: public read, active admin insert and delete |
| `game_owners` | add admin only insert and delete policies | members keep their own row policies |
| `game_edits` | new: `id`, `game_id bigint` (no foreign key, history survives deletion), `game_name`, `edited_by uuid` (fk profiles on delete set null), `edited_at`, `changed text[]`, `before jsonb`, `after jsonb` | RLS: admin select only; no update or delete grant; insert only through `admin_update_game` |
| `cover_trash` | new: `id`, `path`, `game_id bigint` (no fk), `trashed_by`, `trashed_at` | RLS: admin select; written by the admin client in the action; the purge function deletes rows |
| `covers-trash` bucket | new, private, no public policies | files reachable only with the service key |
| `search_games` | also match `name_zh_normalized`; return `name_zh` | ranking unchanged: exact, prefix, rest |
| `admin_update_game(p_game_id bigint, p_name text, p_name_zh text, p_description text, p_description_zh text, p_players_min smallint, p_players_max smallint, p_play_time_min smallint, p_play_time_max smallint, p_category_ids bigint[], p_owner_ids uuid[], p_cover_path text, p_cover_tint text, p_mark_reviewed boolean) returns text` | new, `security invoker`, `set search_path = ''` | raises `42501` unless `private.is_admin()`; returns `'reviewed'` when the game is already reviewed (nothing written), `'notfound'`, `'clash'` for a `23505` on either name, else `'ok'`; in one transaction updates the game, replaces its category links and owner links with the given lists, stamps `reviewed_at`, `reviewed_by` when `p_mark_reviewed`, and inserts the `game_edits` row (only when something changed) |
| `purge-cover-trash` Edge Function | new, plus a daily `cron.schedule` | deletes files in `covers-trash` whose `trashed_at` is older than 30 days, then their rows |

Types are regenerated into `src/lib/supabase/database.types.ts`. The migration `20261119090000_add_game.sql` is not edited (it may already be pushed).

**Review editing, API surface** (Server Actions, `src/app/[locale]/admin/review/actions.ts`, all take `locale`):

| Action | Key inputs | Key outputs | Auth | Key errors |
|---|---|---|---|---|
| `saveGame` | `FormData`: `gameId`, `name`, `nameZh`, `description`, `descriptionZh`, `playersMin`, `playersMax`, `playTimeMin`, `playTimeMax`, `categoryIds`, `ownerIds`, `cover` (File, opt), `coverTint` (opt), `removeCover`, `markReviewed` | `{ status: "ok" }` | active admin | `invalid` (field keys), `clash` (other game), `notFound`, `coverInvalid`, `uploadFailed`, `forbidden`, `error` |
| `createCategory` | `nameEn`, `nameZh` | `{ status: "ok", category }` | active admin | `invalid`, `exists`, `forbidden`, `error` |

Reads: `getReviewQueue` also returns, per row, the Chinese fields, the category ids, and the owners; the loader fetches `getEditorLists()` (all categories, active members) once per page view, in `src/lib/games/review.ts`. After a save the action calls `revalidateGames()` and the client calls `router.refresh()`.

**Review editing, value sourcing**:

| Action | Value produced / displayed | Source |
|---|---|---|
| editor | initial field values | the review row (`games`, `game_categories`, `game_owners`) |
| editor | category choices | `categories` (labels by locale, English fallback) |
| editor | owner choices | `profiles` where `status = 'active'`, `display_name` |
| `saveGame` | new cover path | server generated `{uuid}.webp` or `.jpg` in `covers` |
| `saveGame` | tint | browser `pickTint`, checked on the server as in AC-7 |
| `saveGame` | old cover path | `games.cover_path` read inside `admin_update_game` before the update; the action reads it first to know what to trash |
| `admin_update_game` | `edited_by`, `edited_at` | `auth.uid()`, `now()` |
| `admin_update_game` | `changed`, `before`, `after` | compared field by field inside the function |
| `cover_trash.trashed_at` | purge age | `now()` at insert; the purge uses `trashed_at < now() - interval '30 days'` |
| any page | shown name and description | `localized(name, nameZh, locale)` |

**Review editing, state and invariants**:
- A game is editable only while `reviewed_at` is null; the function enforces it, not just the UI.
- Every `games` change made through the editor has exactly one `game_edits` row (same transaction).
- A file in `covers-trash` has a `cover_trash` row until the purge removes both; no public path ever points at a trashed file.
- Replacing the owner list can leave a game with 0 owners (allowed, AC-11).

**Review editing, security model**:
- Only an active admin can call `admin_update_game`, create categories, change owners of others, read `game_edits` and `cover_trash`, or reach `covers-trash`. Members and guests are refused by RLS and `42501`, tested in pgTAP.
- The secret key is used in `src/app/[locale]/admin/review/actions.ts` (allowed: `actions.ts`) for the cover upload and move, only after the action checks the admin's session and active status, and inside the `purge-cover-trash` Edge Function (service key as a function secret, never in the repo).
- History holds admin and member ids and names. Admin only, no public exposure.

**Configuration required**: none for the original feature (existing Supabase keys). For the amendment: `pg_cron` and `pg_net` enabled on the real project, the `purge-cover-trash` Edge Function deployed, and its service key set as an Edge Function secret (`supabase secrets set`).

**Critical test scenarios**:
- Happy path: a member searches "brass", sees no match, adds "Brass: Birmingham" with players, time, and a cover, lands on its page as owner, and it shows on the shelf; verifies **AC-2**, **AC-4**, **AC-5**, **AC-7**.
- Duplicate: adding "catan " when "Catan" exists saves nothing and shows Catan with "I own this"; a second `add_game` with the same normalized name raises `23505` (pgTAP; the unique index is what covers two saves at the same moment, which one pgTAP session cannot run); a name of only punctuation raises `22023`; verifies **AC-4**, **AC-6**.
- Failure: a forced upload failure and a forced `add_game` failure each leave no game row and no file; a forced cover update failure keeps the game with no cover and no file; an `invalid` answer keeps every typed field; verifies **AC-4**, **AC-8**.
- Toggle: own, remove, Undo on the sheet update the owner list; adding twice returns `owned`; last owner leaving keeps the game on the shelf; verifies **AC-9**, **AC-10**, **AC-11**.
- Auth: a guest is redirected from `/games/new`; a member gets not found on `/admin/review` and `42501` from `set_game_reviewed`; a member's direct update of `reviewed_at` or `cover_path` is refused (pgTAP); verifies **AC-1**, **AC-12**, **AC-13**.
- Review: Looks right moves a game to Reviewed with the admin's name; Mark as not reviewed clears both columns; verifies **AC-14**.
- Search ranking and normalization: "CAT" ranks "Catan" before "Concatenate Cats"; a Chinese query matches a Chinese name; `%` matches only a literal percent (pgTAP and Vitest on `pickTint`, `validateNewGame`); verifies **AC-2**, **AC-7**.
- Editor happy path: the admin opens a game by tapping its title, changes the name, adds a Chinese name, sets two categories, adds an owner, replaces the cover, and taps "Save and looks right"; the game is in "Reviewed" with the new values, one `game_edits` row, and the old cover in `covers-trash`; verifies **AC-16** to **AC-19**, **AC-21**, **AC-22**.
- "Looks right" on the card marks the game reviewed without opening the editor; a Reviewed row now opens the editor too (AC-48); verifies **AC-16**.
- Refusals (pgTAP): a member and a guest cannot call `admin_update_game`, create a category, insert someone else's `game_owners` row, or read `game_edits` and `cover_trash`; the function saves a reviewed game and leaves it reviewed (changed 2026-12-22, AC-50) and returns `clash` for a taken English or Chinese name, writing nothing; verifies **AC-20**, **AC-21**, **AC-25**.
- Failure: a failed new cover upload and a failed `admin_update_game` each leave the old cover public and no trash row; a failed move of the old file keeps the save; verifies **AC-22**.
- Purge: a `cover_trash` row 31 days old is deleted with its file, a 29 day old row stays, and a failed delete keeps its row (Edge Function test with a stubbed Storage client); verifies **AC-23**.
- Chinese display: `/zh` shows the Chinese name and description when present and the English otherwise; `/en` never shows Chinese; Vitest on `localized`, browser check on home, shelf, and sheet; verifies **AC-24**.

### Tags on the Add form (amendment 2026-12-12)

No new tables. The link tables and the three lists are spec 0014's.

**Database** (one migration, `supabase/migrations/20261212090000_add_game_tags.sql`):
- `private.link_game_tags(p_game_id bigint, p_feels text[], p_themes text[], p_mechanics text[]) returns void`: `security definer`, `set search_path = ''`. Raises `42501` unless `auth.uid()` is not null and a `games` row exists with `id = p_game_id`, `added_by = auth.uid()`, and `reviewed_at is null`. Collects every slug that is not in its group's table; any found raises `23503` naming them (`feels:x`, like `batch_add_game`). Then `insert ... select ... where slug = any (list)` into `game_feels`, `game_themes`, `game_mechanics` (slugs repeated in a list are stored once, because `= any` matches a row once). `revoke all ... from public, anon`; `grant execute ... to authenticated`.
- `public.add_game(..., p_description text, p_feels text[] default '{}', p_themes text[] default '{}', p_mechanics text[] default '{}') returns bigint`: the old signature is dropped first, then this one is created with the same body plus a call to `private.link_game_tags` after the `games` and `game_owners` insert; a null list counts as empty. Still `security invoker`. Grants as before (`authenticated` only).
- The helper's access to `private` for `authenticated` follows how `private.is_admin()` is already granted.

**Server Action** (`src/app/[locale]/games/new/actions.ts`): `addGame` reads `data.getAll("feels")`, `getAll("themes")`, `getAll("mechanics")` (keeping only strings), and passes them as `p_feels`, `p_themes`, `p_mechanics`. `AddGameResult` is unchanged: a `23503` or any other unknown code is the existing `error` answer with its debug note. The exact name check, the cover steps, and the redirect do not change.

**Reads**: `getChoiceLists()` in `src/lib/games/review.ts` returns `{ feels, themes, mechanics }` as `EditorChoice[]` in `position`, then `id` order. `getEditorLists()` is rewritten to call it. `AddGameLoader` calls it in a `try`; on a throw it logs with `logFailure("database", "read tag lists", error)` and passes three empty lists.

**UI**: `AddGame` and `NewGameForm` take a `choices` prop `{ feels, themes, mechanics }`. `NewGameForm` holds three `number[]` states (ids). On submit it appends one `feels`, `themes`, or `mechanics` entry per tick, using the slug found in the list. The three groups come from `addGame.form.groups.{feel,theme,mechanic}.title`; they render between the description field and `CoverPicker`, each only when its list is not empty. Ticks are not part of `validateNewGame` (they cannot be invalid from the UI) and stay on the form after any non success answer.

**Value sourcing** (tags on the Add form):

| Action | Value produced / displayed | Source |
|---|---|---|
| Add page | the three lists, labels, hints | `feels`, `themes`, `mechanics` read by `getChoiceLists()`; label by `choiceLabel(choice, locale)`, hint by `choiceHint` |
| `NewGameForm` | what is ticked | component state, ids from the list rows |
| `NewGameForm` submit | slugs sent | the `slug` of each ticked row in the same list |
| `addGame` | `p_feels`, `p_themes`, `p_mechanics` | `FormData` entries `feels`, `themes`, `mechanics` (empty when absent) |
| `private.link_game_tags` | game to link | the id `add_game` just created |
| `private.link_game_tags` | who may link | `auth.uid()` against `games.added_by` and `games.reviewed_at` |
| `link_game_tags` | `feel_id`, `theme_id`, `mechanic_id` | looked up by slug in the group's own table |
| game page and sheet | chips | spec 0014 `getGameDetail`, after `revalidateGames()` (already called by `addGame`) |
| review editor | filled ticks | spec 0014 `feelIds`, `themeIds`, `mechanicIds` from the link tables |

**Key invariants**:
- A game and its owner and its links exist together or not at all (one transaction).
- Every link row points at a choice in its own group (foreign keys, plus the slug check).
- Only an admin writes the link tables over the API; the one member path is the private helper, limited to the member's own unreviewed game.

**Security model**: unchanged for `feels`, `themes`, `mechanics` (public read, no writes) and for the link tables (public read, admin only writes over the API). The helper is `security definer`, so it re checks identity and game state itself, inserts nothing but link rows, and is not callable by `anon` or exposed as an API route (private schema). No new secret or env var.

**Critical test scenarios** (tags on the Add form):
- Happy path: a member opens `/games/new`, searches, picks "Add it yourself", ticks one feel, two themes, and three mechanics, saves, lands on the game page, and sees the three chip rows; verifies **AC-26**, **AC-27**.
- No ticks: saving with nothing ticked works as before and shows no chip rows; verifies **AC-26**, **AC-27**.
- Duplicate name: saving a name that exists shows the existing game and keeps every tick; verifies **AC-27**.
- Unknown slug (pgTAP, and a Vitest check of the action's error mapping): `add_game` with `feels => '{nope}'` raises `23503` and leaves no game, owner, or link; the action returns `error`, not a name message; verifies **AC-28**.
- Repeated slug (pgTAP): the same slug twice stores one link; verifies **AC-28**.
- Permissions (pgTAP): a member cannot insert into `game_feels` directly; `private.link_game_tags` refuses another member's game, a reviewed game, and a guest (`42501`); verifies **AC-29**.
- Review: the admin opens that game in "To review" and sees the member's ticks; changing them writes the usual `game_edits` row, and the add itself wrote none (pgTAP and browser); verifies **AC-30**.
- Failure: with the lists read forced to fail, the form shows without the three groups and still saves a game; verifies **AC-31**.
- Layout: at 360 px the three groups wrap and the page does not scroll sideways; `/zh` shows Chinese labels and hints; verifies **AC-26**, **AC-31**.

### Delete a game (amendment 2026-12-12)

No new tables or columns.

**Database** (one migration, `supabase/migrations/20261212100000_super_admin_delete_game.sql`):
- `drop policy "admins delete any game" on public.games;` then `create policy "super admin deletes any game" on public.games for delete to authenticated using ((select private.is_super_admin()));`. The existing `grant delete on public.games to authenticated` stays.
- `create or replace function private.log_admin_action()` with the body from `20261025090000_admin_tools.sql`, changed in one place: the `if owner_id is not distinct from actor then return null; end if;` skip runs only when `action_name <> 'delete_game'`. Everything else (the `pg_trigger_depth()` and `is_admin()` checks, the cascaded comment skip, the logged columns) stays the same. The migration `20261025090000_admin_tools.sql` is not edited.
- Regenerate `database.types.ts` (no type change expected; run it to be sure).

**Server Action** (`src/app/[locale]/admin/review/actions.ts`):

| Action | Key inputs | Key outputs | Auth | Key errors |
|---|---|---|---|---|
| `deleteGame` | `gameId: number` | `{ status: "ok" }` | active super admin (`checkSuperAdmin`, then the policy) | `notFound` (no row came back, or a bad id), `forbidden` (not the active super admin), `error` (any database error) |

Order inside `deleteGame`: check `gameId` is a positive whole number (else `notFound`); `checkSuperAdmin` (not `superAdmin` → `forbidden`); the delete with `.select("id, cover_path").maybeSingle()` (an error → `error` with `logFailure`; no row → `notFound`); `revalidateGames()`; if `cover_path` is not null and the admin client counts no `games` row with that `cover_path`, call the existing `trashCover(path, gameId, id)`; return `ok`. `trashCover` already swallows and logs its own failures (AC-35). If the shared path count itself fails, log it with `logFailure`, skip the move (the file stays in `covers`, a harmless orphan), and still return `ok`. A shared path writes no `cover_trash` row.

Cache and open pages: `revalidateGames()` (`updateTag`) expires the cached games reads for everyone, so the next view of home, shelf, Top 1000, or a game page by anyone is correct. Pages already open in other tabs or on other phones keep showing the game until they refresh or navigate. Opening its sheet from such a page shows the sheet's existing not found state (`sheet-host.tsx`), and `/games/{id}` is a 404 (the proxy check is a live read). The public CDN may still serve the old cover URL for a short while after the move; accepted. A super admin who has the editor open for the game in another tab gets the editor's existing `notFound` message on save (`review-editor.tsx`). A cover replaced in that tab at the same moment as the delete could get two `cover_trash` rows for one path; the purge treats the second as a file already gone. Accepted as too rare to code for.

Top picks: a deleted game leaves a gap in a member's top pick positions (for example 1, 3, 4). Nothing in the app reads `top_picks` yet, and `save_top_picks` rewrites the whole list on the next save, so the gap is harmless; the future top picks UI must sort by `position` and tolerate gaps.

**Reads**: `getReviewQueue` adds `ratings(count), comments(count)` to `COLUMNS`; `ReviewRow` gains `ratingCount: number` and `commentCount: number` (0 when the embed comes back empty). `ReviewLoader` passes `viewer.role === "super_admin"` down to `ReviewItem` as `canDelete`.

**UI**:
- `src/components/review/delete-game-button.tsx` (client): props `gameId`, `labels` (`DeleteGameLabels`: `button`, `title`, `body`, `confirm`, `cancel`, `error`, all built on the server), optional `onDeleted` and `disabled`. Holds `open`, `busy`, and `failed`. Opening sets `failed` to false. While `busy`, it ignores `onOpenChange(false)` (Escape, a tap outside) and passes `busy` so Cancel is turned off. Confirm calls `deleteGame`; `ok` or `notFound` → close and `router.refresh()`; anything else, `forbidden` included (the loader already keeps everyone else off the page), or a throw → keep open and show `errorLabel` through the dialog's new `error` prop.
- `ReviewItem` renders it next to `ReviewButton` (both tabs) only when `canDelete`, in a `flex flex-wrap gap-2` row so both buttons fit at 360 px.
- The editor: `ReviewItem` passes the same `deleteLabels` (or null for an admin) through `EditableRow` to `ReviewEditor`, which renders its own `DeleteGameButton` at the left of its footer (last in the DOM, `order-first sm:order-none sm:mr-auto`: far left from `sm` up, at the bottom on a phone) with `onDeleted={onClose}`, so a delete closes the editor without the unsaved changes prompt before `router.refresh()`. Plain labels cross to the client instead of a server built node, because the editor must pass its own close callback.
- `ConfirmDialog` gains `error?: string`, shown as `<p role="alert">` in the destructive colour inside `DialogContent`, above the footer, and its Cancel button is turned off while `busy`. The community page does not pass `error`, and turning Cancel off while busy is a harmless change there.
- Messages under `review.delete` in `messages/en.json` and `messages/zh.json`. Chinese plurals have only the `other` form, so the zh strings drop the `one` branch:

| Key | English | Chinese |
|---|---|---|
| `button` | Delete | 删除 |
| `title` | Delete {name} for good? | 永久删除「{name}」？ |
| `owners` | {count, plural, one {# owner} other {# owners}} | {count, plural, other {# 位拥有者}} |
| `ratings` | {count, plural, one {# rating} other {# ratings}} | {count, plural, other {# 个评分}} |
| `comments` | {count, plural, one {# comment} other {# comments}} | {count, plural, other {# 条评论}} |
| `goes` | {list} will go with it. | {list}将一并删除。 |
| `nothing` | Nobody owns, rated, or commented on it. | 没有人拥有、评分或评论过这款游戏。 |
| `alsoGoes` | Its top picks, wishlist entries, and tags go too. | 它的前五推荐、心愿单记录和标签也会删除。 |
| `cover` | The cover goes to the recycle bin for 30 days. | 封面会在回收站保留 30 天。 |
| `confirm` | Delete | 删除 |
| `cancel` | Cancel | 取消 |
| `error` | Could not delete. Try again. | 删除失败，请重试。 |

  The list is joined with next-intl `format.list(items, { type: "conjunction", style: "long" })` over only the counts above zero (one item stands alone; two or three join with "and" in English and "和" in Chinese). The name in the title is `localized(row.name, row.nameZh, locale)`, so a game with no Chinese name shows its English name on `/zh`. The owner count is `row.owners.length`, which includes disabled owners (they still lose their ownership). The counts are read when the page loads; a rating added after that is not in the number, which is accepted. The Chinese text still gets the native reader check from the PR template.

**Value sourcing** (delete a game):

| Action | Value produced / displayed | Source |
|---|---|---|
| Review row | whether Delete shows | `getViewer()`: `role = 'super_admin'` and `status = 'active'` (the loader already rejects anyone not active) |
| dialog | game name | `localized(row.name, row.nameZh, locale)`, the same value the row shows |
| dialog | owner count | `row.owners.length` (from `game_owners`, already loaded) |
| dialog | rating count, comment count | `ratings(count)`, `comments(count)` embedded in `getReviewQueue` |
| dialog | the joined list | next-intl `format.list` over the non zero counts, in the page language |
| dialog | the cover line | shown when `row.coverPath` is not null |
| `deleteGame` | who may delete | `checkSuperAdmin`: verified claims plus `profiles.role` and `status`; then the `games` delete policy |
| `deleteGame` | cover to trash | `cover_path` returned by the delete itself (no read before) |
| `deleteGame` | whether the path is shared | admin client count of `games` where `cover_path` equals it, after the delete |
| `cover_trash` | `game_id`, `trashed_by`, `trashed_at` | the deleted id, the super admin's id from `checkSuperAdmin`, `now()` |
| `admin_actions` | the log row | the `log_admin_game_delete` trigger, from `auth.uid()` and the old row |

**Key invariants**:
- Only the active super admin can delete a `games` row through the API; postgres and the secret key still can (the dashboard and seed scripts).
- Every super admin game delete has exactly one `delete_game` log row holding the full old row.
- No live game ever points at a trashed file: the cover moves only after the row is gone, and only if no other game uses it.

**Security model**: the super admin gains nothing new except the button; admins lose the game delete they had over the API (admins keep deleting comments and editing games). The secret key is used in `actions.ts` only, after `checkSuperAdmin`, for the shared path count and the existing `trashCover`. No new personal data, secret, or env var.

**Critical test scenarios** (delete a game):
- Happy path (browser, local stack, 360 px and 1280 px): the super admin opens Review, taps Delete on a game with an owner, a rating, and a comment, reads "1 owner, 1 rating and 1 comment will go with it.", confirms, and the row is gone; the game is not on the shelf and its page is a 404; the cover is in `covers-trash` with a `cover_trash` row; verifies **AC-32** to **AC-35**.
- Reviewed tab: the same works on a reviewed game; verifies **AC-32**, **AC-34**.
- Editor: the super admin opens a game in the editor, changes its name, taps the footer Delete, confirms; the editor closes with no unsaved changes prompt and the row is gone; an admin's editor has no Delete; verifies **AC-32**.
- Cancel: Cancel and Escape leave the game in place; verifies **AC-33**.
- Admin view (browser): an admin sees no Delete button on either tab; verifies **AC-32**.
- Permissions (pgTAP, new file `supabase/tests/database/15_delete_game.test.sql`): an admin, a member, a guest, and a disabled super admin each delete nothing; the super admin deletes a game and its owners, ratings, comments, top picks, wishlist entries, and tag links go; its `game_edits` row stays; verifies **AC-34**, **AC-36**.
- Log (pgTAP): the super admin deleting a game someone else added writes one `delete_game` row; deleting a game they added also writes one; cascaded comments write none; an admin updating their own game still writes none; verifies **AC-37**.
- Action (Vitest, stubbed clients, in `actions.test.ts`): a non super admin gets `forbidden` and no delete is sent; no row back gives `notFound`; a database error gives `error`; a shared cover path is not trashed; a failed trash still returns `ok`; verifies **AC-35**, **AC-36**, **AC-38**.
- Already gone: deleting a game another tab just deleted closes the dialog and refreshes with no error; verifies **AC-38**.
- Busy: while the delete runs, Cancel is off and Escape does not close the dialog; a failed delete shows the error, and reopening the dialog clears it (Vitest or browser with a slow stubbed action); verifies **AC-38**.
- Open sheet: a sheet opened from a page loaded before the delete shows its not found state, with no crash; verifies **AC-34**.
- Text: `/zh` shows the Chinese dialog with Chinese counts; all zero shows the "Nobody" line; a game with no cover has no cover line; verifies **AC-33**, **AC-38**.

### Search on Review (amendment 2026-12-12)

No database change: no migration, no new column, no RPC.

**Where the search runs**: on the server, because the list is paged (30 rows, Show more up to 300) and hiding loaded rows in the browser, as the shelf does, would miss games past Show more. Decided with the user on 2026-12-12; the runner up was the shelf's browser only filter, which is instant but wrong on a long queue.

**Pure rules** (`src/lib/games/review-filter.ts`, no server imports, Vitest in `review-filter.test.ts`): `ReviewPicks` (`q`, `players`, `mechanics`), `parseReviewPicks` (the shelf's `parsePicks` with only mechanics known), `reviewMatchIds` (builds the shelf's `SearchRecord`s and calls its `matchingIds`, so the rules cannot drift), `reviewPickCount`, `isReviewFiltering`, `reviewHref(tab, picks, shown?)` (the shelf's `writeQuery`, plus `tab=done` and `shown`), and `REVIEW_PLAYERS_END = 20` (the review editor's slider end).

**Reads** (`src/lib/games/review.ts`): `getReviewQueue(tab, shown, picks)`. With nothing picked it is the same single read as before. With a pick, it first reads every game on the tab with small columns only (`id, name, name_zh, players_min, players_max, game_mechanics(choice:mechanics(slug))`), runs `reviewMatchIds`, and returns `{ rows: [], total: 0 }` on no match; otherwise the usual read gets `.in("id", ids)`, so order, paging, and the `total` count work unchanged. The loader reads the choice lists on both tabs now (`getEditorLists` on "To review", `getChoiceLists` on "Reviewed"), then parses the picks against the mechanic slugs, then reads the queue.

**UI**:
- `src/components/review/review-filters.tsx` (client): the search box, the Filters button, chips, Clear all, the status line, and the empty state; it wraps the server rendered rows and Show more as `children`, dimmed with `aria-busy` while a `useTransition` router replace runs. Every change calls `router.replace(reviewHref(tab, picks), { scroll: false })` from `@/i18n/navigation`. The box keeps its own text; the address catches up after 300 ms, and a returning answer to the box's own last search never overwrites what is typed.
- `src/components/review/review-filter-panel.tsx` (client): the shelf's sheet with the players slider and mechanic chips only. It edits a draft; `ReviewFilters` applies it on close if anything changed.
- Shared from the shelf without changing how it looks: `Group` and `SliderGroup` are now exported from `filter-panel.tsx`, the sheet classes moved to `filterSheet` in `filter-styles.ts`, and `playersLabel` from `range-label.ts`.
- Messages: the shelf's `shelf.filter` strings are reused (sent to the browser with `review.filter`); new keys under `review.filter`:

| Key | English | Chinese |
|---|---|---|
| `search` | Search by name | 搜索游戏名称 |
| `apply` | Show games | 查看游戏 |
| `matches` | {count, plural, =0 {No games match} one {# game matches} other {# games match}} | {count, plural, =0 {没有符合的游戏} other {符合 # 款游戏}} |
| `emptyBody` | Try fewer filters or a shorter name. Only this list is searched. | 试试减少筛选条件，或缩短名称。只搜索当前列表。 |

**Value sourcing** (search on Review):

| Action | Value produced / displayed | Source |
|---|---|---|
| Review loader | the picks | `searchParams` (`q`, `players`, `mechanic`) through `parseReviewPicks`, mechanic slugs from `getChoiceLists` |
| Review list | which games show | `reviewMatchIds` over the tab's small columns read, then `.in("id", ids)` |
| status line | N games match | `count: "exact"` of the filtered read |
| panel | mechanic chip names | `mechanics.name_en` / `name_zh` through `localized`, in `position` order |
| panel | slider end | `REVIEW_PLAYERS_END` (20), or a larger `players` end from the address |

**Security model**: nothing new. The extra read runs with the admin's own session under the existing public read policies, on a page that only active admins reach (AC-13). The search text never reaches SQL: it is matched in JavaScript, and only whole number ids go into the filter.

**Critical test scenarios** (search on Review):
- Pure (Vitest): names in both languages, case, and punctuation; players overlap and missing counts; mechanics any of; all three together; address parsing, unknown slugs, and the 100 character cap; `reviewHref` keeps the tab, drops `shown`, adds it for Show more; verifies **AC-40**, **AC-42**.
- Browser (`e2e/review-search.spec.ts`, local stack, 360 px and 1280 px): typing a name in lower case without spaces finds two new games and writes `q`; a mechanic picked in the panel applies only on close and its chip removes it; `players=10-15` in the address keeps the 8 to 12 game and drops the 2 player one; no match shows the empty state and Clear all restores the list; switching tabs keeps `q`; `/zh` shows the Chinese box; no sideways scroll; verifies **AC-39** to **AC-43**, **AC-45**.
- By hand: mark a filtered game "Looks right" and the search stays; type fast and the box is never overwritten; verifies **AC-44**.

### Edit reviewed games and quick owners (amendment 2026-12-22)

**Mode**: ENHANCEMENT of the Review page on the existing stack (Next.js 16 Server Actions, Supabase RPC, next-intl). Decided with the user on 2026-12-22: quick add on each row (add and remove, saved at once), a save keeps a reviewed game reviewed, a quick owner change never changes review status, the Reviewed row opens the editor like To review, and the reviewed editor shows only Save and Cancel.

**Data model**: no new table or column. `game_owners`, `game_edits`, and `games.reviewed_at` and `reviewed_by` are used as they are.

**Migration** `supabase/migrations/20261222090000_edit_reviewed_games.sql` (the earlier migrations are not edited):

1. `create or replace function public.admin_update_game(...)` with the same arguments and grants, copied from `20261125090000_category_groups.sql`, with two changes: the `if g.reviewed_at is not null then return 'reviewed'` branch is removed, and the final stamp becomes `if p_mark_reviewed and g.reviewed_at is null then ... end if` (a reviewed game keeps its reviewer and time). Its return values are now `ok`, `notfound`, `clash`. A comment above the function records that `reviewed` is gone.
2. New `public.admin_change_game_owner(p_game_id bigint, p_member_id uuid, p_add boolean) returns text`, `language plpgsql`, `security definer`, `set search_path = ''`. Steps: `private.is_admin()` else `42501`; `select ... from public.games where id = p_game_id for update` (not found: `notfound`); read the current owner ids as a sorted array; when adding, check `p_member_id` is an active member (`profiles.status = 'active'`, else `inactive`) unless already an owner; if the set would not change return `unchanged`; insert (`on conflict do nothing`) or delete the one row; call `private.write_game_edit(p_game_id, g.name, array['owner_ids'], jsonb_build_object('owner_ids', old), jsonb_build_object('owner_ids', new))`; return `ok`. `revoke all ... from public, anon`; `grant execute ... to authenticated`. Does not touch `games.reviewed_at`.
3. Regenerate `src/lib/supabase/database.types.ts`.

**Server actions** (`src/app/[locale]/admin/review/actions.ts`):

| Action | Key inputs | Key outputs | Auth | Key errors |
|---|---|---|---|---|
| `saveGame` (changed) | as before | `{ status: "ok" }` | active admin | `alreadyReviewed` removed; the read of `reviewed_at` before the save is dropped; `markReviewed` is sent only by To review rows |
| `changeOwner` (new) | `gameId`, `memberId` (uuid), `add` (boolean) | `{ status: "ok" }` or `{ status: "unchanged" }` | active admin | `notFound`, `inactive`, `forbidden`, `error` |

`changeOwner` checks that `gameId` is a positive whole number and `memberId` looks like a uuid (else `notFound`), calls the RPC with the admin's own session, maps `42501` to `forbidden`, and on `ok` calls `revalidateGames()`. Failures go through `logFailure` (no member ids or names in logs beyond the game id).

**Components** (`src/components/review/`):

- `review-lists-provider.tsx`: a small client context holding `EditorLists`, rendered once in `ReviewLoader` inside the existing `IntlClientProvider`. `EditableRow` and the owner control read it with a hook, so the lists are not repeated in every row's props. (Runner up: keep passing `lists` as a prop; simpler, but the Reviewed tab can show up to 300 rows and each would carry the whole list.)
- `editable-row.tsx` takes a `reviewed` boolean and gets the owner control slot; when `reviewed` it passes `reviewed` on to the editor. The Reviewed branch in `review-loader.tsx` now renders `EditableRow` too and the old name `SheetLink` becomes the "View game page" link.
- `review-editor.tsx`: with `reviewed` it hides "Save and looks right", never sends `markReviewed`, and shows the hint line (`review.editor.staysReviewed`). The `alreadyReviewed` case, its message, and the stale row refresh are removed.
- `owner-chips.tsx` (new, client): the chips, the x buttons, the "Add owner" button, the alert line, and the pending state; calls `changeOwner` in `useTransition`, then `router.refresh()`.
- `add-owner-dialog.tsx` (new, client): the `Dialog` (same bottom sheet and centered classes as the editor), the search box, and the candidate list. Name matching uses the shelf's folding helper from `src/lib/games/shelf-filter.ts` through a pure function `filterMembers(members, query)` in `src/lib/games/owner-search.ts` (Vitest beside it). It must not import `@/lib/games/shelf` (see the rules in AGENTS.md).
- The loader now calls `getEditorLists()` for both tabs (it replaces the `getChoiceLists()` plus empty `members` branch) and sends `review.owners` and `review.editor` to the browser.

**State transitions**: none new. Review state stays `unreviewed` or `reviewed`; only "Looks right" and "Mark as not reviewed" move a game between them. Editing and owner changes never do.

**Value sourcing**:

| Action | Value produced / displayed | Source |
|---|---|---|
| quick owner change | which game | `gameId` input (the row's id) |
| quick owner change | which member | `memberId` input (the id of the tapped member in `lists.members`, or of the chip being removed in `row.owners`) |
| quick owner change | add or remove | `add` input (true from the dialog, false from a chip's x) |
| quick owner change | who may be added | `lists.members`, active members only (`getEditorLists`), minus the game's current owners |
| quick owner change | `game_edits` editor | `auth.uid()` inside `private.write_game_edit` |
| quick owner change | `game_edits.game_name` | `games.name` read under the row lock |
| quick owner change | `owner_ids` before and after | the `game_owners` rows under the lock, sorted |
| quick owner change | chip names and "Read only" tag | `row.owners` (`display_name`, `status`) from `getReviewQueue` |
| reviewed editor | hint and hidden "Save and looks right" | the `reviewed` flag the row got from the tab it renders in |
| reviewed save | review stamp | unchanged: the saved `reviewed_at` and `reviewed_by` |

**Key invariants**: a save or owner change never alters `reviewed_at` or `reviewed_by` of a reviewed game; every real change writes exactly one `game_edits` row in the same transaction; an `unchanged` owner call writes nothing; a game can have zero owners; only an active member is ever added as an owner.

**Security model**: both functions are `security definer` with an empty `search_path` and check `private.is_admin()` first, as `admin_update_game` does; a member, guest, or disabled admin gets `42501`. The new function is granted to `authenticated` only, and the table policies "admins add any owner" and "admins remove any owner" stay for the editor. No secret key is used. No member email or other private column is read: the member list already carries only id, display name, and status.

**Failure and edge cases**: a game deleted while the page is open gives `notFound` (alert, then refresh). A member disabled while the dialog is open gives `inactive`. Two admins adding different owners at the same moment both succeed (each call locks the row in turn and touches one member). Two admins saving the editor at the same moment: last save wins, as before. An editor opened from a reviewed row stays on screen if another admin marks the game "not reviewed"; the save then goes through and the game stays not reviewed (AC-50).

**Critical test scenarios** (edit reviewed games and quick owners):
- pgTAP: `admin_update_game` on a reviewed game returns `ok`, writes the new values and one `game_edits` row, and leaves `reviewed_at` and `reviewed_by` as they were; with `p_mark_reviewed` true on a reviewed game the stamp is not rewritten; on an unreviewed game `p_mark_reviewed` true still stamps; verifies **AC-50**, **AC-51**.
- pgTAP: `admin_change_game_owner` add `ok` (row inserted, one `game_edits` row with sorted before and after ids, review status untouched), add again `unchanged` (no history row), remove `ok`, remove the last owner `ok`, add a disabled member `inactive`, remove a disabled owner `ok`, missing game `notfound`; a member, a guest, and a disabled admin get `42501` and nothing is written; the `on_owner_added` trigger still ran; verifies **AC-54**, **AC-55**.
- Vitest, actions: `changeOwner` maps each RPC answer, `42501` to `forbidden`, a bad id to `notFound`, calls `revalidateGames()` only on `ok`; `saveGame` no longer reads `reviewed_at`, has no `alreadyReviewed`, and never sends a stamp request for a reviewed game; verifies **AC-50** to **AC-56**.
- Vitest, pure and render: `filterMembers` (case, spaces, punctuation, full width, empty query, no match, already owners left out); `OwnerChips` shows chips, the "No owners yet" line, the "Read only" tag, and turns controls off while pending; the reviewed editor has no "Save and looks right" and shows the hint; verifies **AC-49**, **AC-52**, **AC-53**, **AC-56**.
- Browser (`e2e/review-reviewed-edit.spec.ts`, local stack, 360 px and 1280 px): on the Reviewed tab tap a name, change the description, tap Save, and the game stays in Reviewed with the new text and the same "Reviewed by" line; on both tabs add an owner through the dialog with a typed search, see the chip, remove it with the x, and see the shelf's owner count follow; the owner area never opens the editor; no sideways scroll at 360 px; `/zh` shows Chinese text; verifies **AC-48**, **AC-49**, **AC-52** to **AC-57**.

## Build plan

Ordered as Tracer Bullet (the project approach): one thin thread from the database to a saved game first, then each strand thickened.

1. [x] Migration `20261119090000_add_game.sql`: duplicate check, unique name index, `reviewed_at`, `reviewed_by` (named constraint), backfill, guard update, grants, `search_games`, `add_game`, `set_game_reviewed`. Rewrite lines 225 to 233 of `01_foundation_thread.test.sql` for the unique rule. Regenerate `database.types.ts`. Satisfies **AC-5**, **AC-6**, **AC-12**
2. [x] pgTAP file `supabase/tests/database/09_add_game.test.sql`: search normalization and order, `%` as plain text, `mine` and `exact`, `add_game` makes game plus owner, same name `23505`, punctuation only `22023`, guest no execute, disabled member refused, adder cannot write `reviewed_*` or `cover_path` (`42501`), admin `set_game_reviewed` both ways and a double mark keeping the first reviewer, backfill marked existing rows. Satisfies **AC-2**, **AC-4**, **AC-5**, **AC-6**, **AC-10**, **AC-12**, **AC-14**
3. [x] Thin thread: `src/proxy.ts` skips `new`, `authRedirect` guards `/games/new`, Add tab `enabled: true`, `/games/new` page with the search box, `searchGames`, results with names and owners, "Add it yourself" with a name only form, `addGame` (no cover) redirecting to the new game page, `revalidateGames()`. Satisfies **AC-1**, **AC-2**, **AC-4**, **AC-5**
4. [x] Full form: `validateNewGame` (shared, Vitest), all fields with field messages, the `exists` answer showing the existing game with "I own this", result "I own this" via `markOwned`. Satisfies **AC-3**, **AC-4**, **AC-6**
5. [x] Cover: `cover-image.ts` (`pickTint`, quality steps, byte checks, Vitest), `cover-picker.tsx` with preview, server checks, upload, cover columns, cleanup on each failure. Satisfies **AC-7**, **AC-8**
6. [x] Sheet dock: `getViewer` gains `role` and `status`; `own-actions.ts` (`getOwnState`, `markOwned`, `unmarkOwned`); `own-button.tsx` with guest link, read only state, Undo for 5 seconds, sheet reload or `router.refresh()`; read only message on the Add page. Satisfies **AC-9**, **AC-10**, **AC-11**
7. [x] Admin: nav `admin` audience and the Review item; `getReviewQueue`; `/admin/review` page, loader with `notFound()`, tabs, rows, Show more, Looks right and Mark as not reviewed actions. Satisfies **AC-13**, **AC-14**
8. [x] Seeds: `supabase/seed.sql` and `src/lib/games/games-file.ts` (the SQL `pnpm seed:games` writes) set `reviewed_at = now()` on insert, and `reviewed_at = coalesce(reviewed_at, now())` in the update branch (a file entry you wrote counts as checked); update their tests. Satisfies **AC-12**
10. [x] Migration `20261124090000_review_edit.sql`: Chinese columns and indexes, guard update, `categories` and `game_categories` with seed, admin `game_owners` policies, `game_edits`, `cover_trash`, private `covers-trash` bucket, `search_games` update, `admin_update_game`. Regenerate `database.types.ts`. Satisfies **AC-17**, **AC-20**, **AC-21**, **AC-24**, **AC-25**
11. [x] pgTAP file `supabase/tests/database/10_review_edit.test.sql` for every refusal and result in the critical scenarios above; update `05_merge_readiness.test.sql` if it flags the new tables. Satisfies **AC-20**, **AC-21**, **AC-25**
12. [x] Pure code with Vitest: `src/lib/games/edit-game.ts` (validation for the editor fields), `localized()`, and the "what changed" helper if the client needs one. Satisfies **AC-17**, **AC-19**, **AC-24**
13. [x] Editor thin thread: Review loader passes editor data; clickable cover, name, and description on "To review" rows; `ReviewEditor` modal with text fields, players, minutes, `saveGame` (no cover, categories, or owners yet), "Save" and "Save and looks right", `router.refresh()`. Satisfies **AC-16**, **AC-17**, **AC-19**
14. [x] Strands: Chinese tab, categories picker with `createCategory`, owners picker, cover replace and remove with trash move and failure cleanup, unsaved changes prompt, clash and already reviewed messages. Satisfies **AC-17**, **AC-18**, **AC-19**, **AC-20**, **AC-22**, **AC-25**
15. [x] Recycle bin purge: `purge-cover-trash` Edge Function, `pg_cron` schedule through `pg_net`, secret set, test with a stubbed client. Verify `pg_cron` and `pg_net` first; if unavailable, switch to the Vercel cron and update this spec. Satisfies **AC-23**
16. [x] Chinese display on public pages: cached reads take `locale`, `localized()` in home, shelf, sheet, game page, Add search, and Review; messages in `messages/en.json` and `messages/zh.json` for the editor; browser checks at 360 px and 1280 px (editor open, save, Chinese tab). Satisfies **AC-24**, **AC-15**
9. [x] Messages in `messages/en.json` and `messages/zh.json` (`addGame`, `review`, `shell.tabs.review`, dock additions), metadata with alternates and `robots: { index: false }`, Vitest for nav audiences and `authRedirect`, browser checks for add, toggle, and review at 360 px and 1280 px. Satisfies **AC-1**, **AC-13**, **AC-15**
17. [x] Migration `20261212090000_add_game_tags.sql`: `private.link_game_tags`, drop the old `add_game` and create it with the three defaulted lists, grants. Regenerate `database.types.ts`. Satisfies **AC-27**, **AC-28**, **AC-29**
18. [x] pgTAP: extend `supabase/tests/database/09_add_game.test.sql` (the existing `add_game` calls still pass six arguments, which the defaults allow): member add with tags makes the links, empty lists make none, unknown slug `23503` and nothing saved, repeated slug stored once, a member cannot insert a link directly, the helper refuses another member's game, a reviewed game, and a guest. Satisfies **AC-27**, **AC-28**, **AC-29**, **AC-30**
19. [x] Thin thread: `getChoiceLists()` extracted in `src/lib/games/review.ts` (`getEditorLists` calls it); `addGame` reads the three lists from `FormData` and passes them to `add_game`; Vitest for the action's `23503` to `error` mapping. A game saved with tags shows its chips on the game page. Satisfies **AC-27**, **AC-28**
20. [x] Move `ChoiceGroup` to `src/components/games/choice-group.tsx` with an `emptyLabel` prop; update `review-editor.tsx` to pass its own legend and empty text. The review editor must look and behave as before. Satisfies **AC-26**, **AC-30**
21. [x] Form: `AddGameLoader` reads the lists (with the logged fallback to empty), `AddGame` and `NewGameForm` take `choices`, three groups between description and cover, slugs appended on submit, ticks kept on every non success answer. Satisfies **AC-26**, **AC-27**, **AC-31**
22. [ ] Messages `addGame.form.groups.*` in `messages/en.json` and `messages/zh.json` (same text as the editor titles, native reader check for the Chinese), update `e2e/add-game.spec.ts` (tick one of each, save, chips on the page; 360 px no sideways scroll; `/zh`). Satisfies **AC-26**, **AC-30**, **AC-31**

Delete a game (amendment 2026-12-12), still Tracer Bullet: the database rule first, then one thin thread from the button to a deleted row, then the strands.

23. [x] Migration `20261212100000_super_admin_delete_game.sql`: swap the `games` delete policy to `private.is_super_admin()`, recreate `private.log_admin_action()` so `delete_game` is always logged. Regenerate `database.types.ts`. Satisfies **AC-36**, **AC-37**
24. [x] pgTAP: new `supabase/tests/database/15_delete_game.test.sql` for every refusal, the cascades, the kept `game_edits` row, and the log rules in the critical scenarios. Update `04_admin_tools.test.sql`: the member check (lines 120 to 126) stays. The games block (lines 141 to 150) becomes "an admin deleting a game is not an error", then "Bob Game is still there", "no `delete_game` row", and "its comments are still there"; every later `admin_actions` total in the file drops by the rows this block no longer writes (the delete row; the cascaded comments never wrote any). The "super admin deletes a game that has 20 comments", "logs once", "its comments went with it", and "cascaded comment deletes add no log rows" checks move to file 15, run as a super admin. Satisfies **AC-34**, **AC-36**, **AC-37**
25. [x] Thin thread: `checkSuperAdmin` in `member-check.ts`; `deleteGame` in `actions.ts` (no cover step yet); `canDelete` from the loader; `DeleteGameButton` with a plain title and body on the row and in the editor footer; confirm deletes and refreshes (the editor closes first). A game deleted from Review is gone from the shelf. Satisfies **AC-32**, **AC-34**, **AC-36**
26. [x] Cover: after the delete, the shared path count and `trashCover`; Vitest for `deleteGame` (forbidden, notFound, error, shared path skipped, failed trash still `ok`). Satisfies **AC-35**, **AC-36**, **AC-38**
27. [x] Dialog text and states: `ratings(count)` and `comments(count)` in `getReviewQueue`, the counted body built in `ReviewItem`, the cover line, the `error` prop on `ConfirmDialog`, busy spinner, already gone handling; `review.delete` messages in English and Chinese. Satisfies **AC-33**, **AC-38**
28. [x] Browser check `e2e/review-delete.spec.ts` (local stack only, 360 px and 1280 px, makes a super admin like `e2e/community.spec.ts` and restores it): delete on both tabs, Cancel, admin sees no button, `/zh` text, no sideways scroll. Add the seed note to `supabase/AGENTS.md` (delete a seeded game for good → also remove it from `data/games.json`). Satisfies **AC-32** to **AC-35**, **AC-38**

Search on Review (amendment 2026-12-12), still Tracer Bullet: the pure rules first, then the server read, then the screen.

29. [x] Pure `src/lib/games/review-filter.ts` on the shelf's `parsePicks`, `matchingIds`, and `writeQuery`, with Vitest. Satisfies **AC-40**, **AC-42**
30. [x] `getReviewQueue(tab, shown, picks)`: the small columns read and `.in("id", ids)`; the loader reads the choice lists on both tabs and parses the picks. Satisfies **AC-40**
31. [x] `ReviewFilters` and `ReviewFilterPanel`, the shelf's `Group`, `SliderGroup`, and `filterSheet` shared; tab links and Show more keep the picks; `review.filter` messages in English and Chinese. Satisfies **AC-39**, **AC-41**, **AC-42**, **AC-43**, **AC-44**, **AC-45**
32. [ ] Browser check `e2e/review-search.spec.ts` against the local stack at 360 px and 1280 px (written, not yet run: the running dev server points at the real project). Satisfies **AC-39** to **AC-43**, **AC-45**
33. [x] (2026-12-15) `cover-picker.tsx`: replace the visible native file input with the two buttons over two hidden inputs (gallery and `capture="environment"`), both feeding the existing `pick`; show "Take photo" only under `(pointer: coarse)`; add the `addGame.cover.takePhoto` and `chooseFile` messages in both languages, satisfies **AC-46**, **AC-47**
34. [x] (2026-12-15, the Vitest check passes; the Playwright check is written but needs the local stack to run) Tests: a Vitest render check that both inputs exist with the right `accept` and `capture`, and that a file from either reaches the pipeline; a Playwright check at 360px (touch emulation shows both buttons) and 1280px (only "Choose file"), satisfies **AC-46**, **AC-47**

Amendment 2026-12-22 (edit reviewed games and quick owners), Tracer Bullet: one owner added through the database, action, and chip first, then the Reviewed editor, then the polish.

35. [ ] Migration `20261222090000_edit_reviewed_games.sql`: `admin_update_game` without the `reviewed` branch and with the guarded stamp, and `admin_change_game_owner` with its grants; regenerate `database.types.ts`. Satisfies **AC-50**, **AC-51**, **AC-55**.
36. [ ] pgTAP `supabase/tests/database/21_edit_reviewed_games.test.sql` for both functions (the cases in the test scenarios), and fix `10_review_edit.test.sql` and `11_category_groups.test.sql`, which expect `reviewed`. Satisfies **AC-50**, **AC-51**, **AC-55**.
37. [ ] Thin thread: `changeOwner` in `actions.ts` and a bare `OwnerChips` (chips with x, no dialog yet) on the To review rows, so one owner can be removed end to end. Satisfies **AC-54**, **AC-55**, **AC-56**.
38. [ ] Pure `src/lib/games/owner-search.ts` with `filterMembers` (Vitest), and `AddOwnerDialog` wired into `OwnerChips`. Satisfies **AC-53**.
39. [ ] `ReviewListsProvider`; `ReviewLoader` reads `getEditorLists()` on both tabs and sends `review.owners` and `review.editor` to the browser; `EditableRow` and `OwnerChips` read the lists from it. Satisfies **AC-57**.
40. [ ] `saveGame`: drop the `reviewed_at` read and the `alreadyReviewed` result; the editor drops its `alreadyReviewed` case and message; update `actions.test.ts`. Satisfies **AC-50**, **AC-51**.
41. [ ] Reviewed rows render `EditableRow` (with `reviewed`), "View game page" replaces the name link, and the editor shows the hint and hides "Save and looks right" for a reviewed game; `OwnerChips` shows on both tabs. Satisfies **AC-48**, **AC-49**, **AC-52**.
42. [ ] Messages: `review.owners.*` and `review.editor.staysReviewed` in `messages/en.json` and `messages/zh.json` with the same keys, remove `review.editor.problem.alreadyReviewed`; the PR needs a native reader check of the Chinese. Satisfies **AC-57**.
43. [ ] Vitest render checks (chips, dialog search and empty states, reviewed editor buttons) and the Playwright check `e2e/review-reviewed-edit.spec.ts`; update `e2e/review-edit.spec.ts`, which expects the old "no editor on Reviewed" behavior. Satisfies **AC-48** to **AC-57**.
44. [ ] Docs: add one line to `docs/daily-log.md`, and tell `/sync` that AGENTS.md's Review notes (if any mention "reviewed games are read only") need a touch up. Satisfies none directly (housekeeping).

## Consequences

**Positive**:
- The "stored once" promise from spec 0002 is now enforced by the database, not by hope.
- The sheet's main action finally works, and the shelf can grow without you typing every game.
- You see every member added game before it can mislead anyone for long.

**Negative / tradeoffs**:
- Two genuinely different games with the same name (a reprint, a regional edition) cannot both exist; the second needs a different name, such as "Catan (2015)". Features 10 and 11 must live with the same rule.
- Admins get a fifth bottom tab, so tabs are narrower at 360 px for you only.
- The cover goes through three steps (upload, insert, cover update) with manual cleanup instead of one transaction; a crash between steps can leave an orphan file in the bucket (no game points to it, harmless, removable later).
- `getViewer()` now reads `profiles` on every nav render (one indexed row, under `Suspense`).
- (Amendment) The admin edits a game's details in the Review editor (replaces the earlier "fix in the Supabase dashboard until feature 19" note). Reviewed games are editable too since 2026-12-22 (AC-48); a save keeps them reviewed.
- (Amendment) Chinese display touches every public read, so the cached reads now cache once per language.
- (Amendment) The recycle bin purge depends on `pg_cron`, `pg_net`, and an Edge Function, which is more moving parts than the rest of the app.
- (Amendment) A trashed cover can only be restored by hand in the dashboard within 30 days.
- (Tags amendment) The manual Add form is longer: three open groups, about 35 chips with mechanic hints, on a phone. All optional.
- (Tags amendment) There is now a second `security definer` path into the link tables (the private helper). It is small and tested, but it is a rule that has to be kept in step with spec 0014 if the link tables change.
- (Tags amendment) Members tag a game before anyone has checked it; the admin reviews and can change the tags in the editor like any other field.
- (Tags amendment) The Add page makes three more small reads per view, uncached.
- (Delete amendment) Plain admins can no longer delete a game, even through the API; when the super admin is away, junk waits. Specs 0002 (AC-12, AC-13) and 0016 (AC-2) are updated to match.
- (Delete amendment) A delete cannot be undone in the app. Restoring means rebuilding the row from its `admin_actions` log entry and moving the cover back from `covers-trash` within 30 days, by hand in the dashboard; owners, ratings, and comments are not in the log and are lost.
- (Delete amendment) Running `supabase/games-data.sql` again brings back a deleted seeded game unless you also remove it from `data/games.json`.
- (Delete amendment) The review list reads two more embedded counts per row, on both tabs, for every admin (only the super admin uses them).
- (Search amendment) Each search or filter change is a server round trip, so it is not as instant as the shelf's; the list dims while it reloads. A search reads every game on the tab (small columns) before the page read; fine for hundreds of games, and the API's default 1000 row cap would start to cut the "Reviewed" tab past 1000 games.
- (Search amendment) The "Reviewed" tab now reads the three choice lists on every view (for the mechanic chips).
- (Search amendment) The Review page and the shelf now share the filter panel pieces, so a change to the shelf's panel look changes Review too.
- The admin not found page may stream with status 200.
- (Reviewed edits amendment) Editing a reviewed game and adding or removing an owner never send it back to To review, so a wrong edit to a reviewed game is not caught by a second look. The `game_edits` row is the only trail, and no screen shows it yet.
- (Reviewed edits amendment) The Reviewed tab now reads the members and the three tag lists on every view, as To review already does (small reads).
- (Reviewed edits amendment) A quick owner removal has no confirm and no Undo; adding the owner back is one tap, and `game_edits` records both.
- (Reviewed edits amendment) Two ways to change owners now exist (the row's chips and the editor's tick list). The editor's list sends the whole owner set, so a chip change made after the editor opened is overwritten by that save (last save wins).

- Search and the own toggle share the one at a time Server Action queue, so a slow search can delay a tap by a moment.

**Neutral**:
- New folder patterns: `src/components/add-game/`, `src/components/review/`, `src/app/[locale]/admin/`.
- The admin log records every review an admin makes on another member's game, with the full row; marking and unmarking writes two entries. Accepted.
- Reviewing bumps `games.updated_at`; nothing reads it today.
- `game_stats` keeps its current columns.

## Follow-up

- [ ] Feature 19 (Admin tools): merging duplicates and cleaning orphan cover files. (Editing game details from the Review page moved into this spec, AC-16 to AC-25; deleting a game moved in too, AC-32 to AC-38.)
- [ ] `ConfirmDialog` now serves the community page and Review: if a third feature needs it, move it to a shared folder (for example `src/components/games/` or a new `src/components/common/`), and have `/sync` note it in `AGENTS.md`.
- [ ] A UI to restore a deleted game (from its `admin_actions` row) if deletes turn out to be mistaken often.
- [ ] Existing, found while building the delete (not caused by it): the Review page logs a React "unique key" warning in `EditableRow` for every viewer (it shows with the delete code taken out too). Worth a `/debug` pass.
- [ ] Existing: `next.config.ts` allows only the `https` storage host for `next/image`, so a cover on the local stack (`http://127.0.0.1`) fails the whole Review list render. `e2e/review-delete.spec.ts` sets its cover after the page loads to avoid it; allowing `http` for a local URL would let local covers show.
- [ ] Show categories on the shelf, home, and game sheet, and filter by category (not in this spec).
- [ ] A UI to restore a trashed cover and to read `game_edits`.
- [ ] Features 10 and 11 must reuse `add_game` (with `source_kind` set) and respect the unique name rule.
- [ ] Check on a real iPhone that Safari shrinks HEIC photos; if `createImageBitmap` cannot read them, the message tells the member to pick a JPEG or PNG.
- [ ] Tags on the Add form (AC-26 to AC-31): a member cannot add tags to an existing game they find in search ("I own this" does not offer them); a separate feature if wanted.
- [ ] `ChoiceGroup` moves out of the review folder: `/sync` should note the shared location in `AGENTS.md` after the build.
- [ ] Spec 0012 (shelf owner filter) is still `Assumed`; unrelated to this feature, but still owed.
- [ ] (Reviewed edits amendment) A screen that shows `game_edits` (who changed what on a reviewed game, and when). Until then the trail is stored but not visible.
- [ ] (Reviewed edits amendment) If owner changes from two admins collide often, make the editor's owner tick list send only the owners it added or removed instead of the whole set.
