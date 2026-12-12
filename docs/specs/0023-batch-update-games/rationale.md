# 0023. Batch update games: rationale

## Context

Many games on the shelf came in through batch add (spec 0020) or the Add form with gaps: no Chinese description, no mechanics, no play time, or the wrong feel. The only way to fix them is the Review editor, one game at a time, which is slow for dozens of games. The batch add API can't help, because by design it never changes the details of a game that already exists: a retry or a duplicate name must never overwrite saved data.

You already run a manual loop for adding games: Excel rows, a ChatGPT prompt from the workbench page, Postman with the batch key, then a check in Review. You want the same loop for fixing games: ChatGPT writes corrected details for known games, Postman sends them, and each changed game waits for your check. You decided the update matches games by `game_id`, overwrites what you send, uses the same key, can replace covers, carries up to 10 games per request, and sends every changed game back to To review.

The forces: the change must be safe to retry (Postman sends twice, ChatGPT repeats a game), must not wipe data by accident when ChatGPT leaves something out or writes `null` for "don't know", must keep writing the `game_edits` history rows the Review editor writes, and must not weaken the batch add route's promise. Covers must stay WebP or JPEG under 150 KB, which only a browser can produce, since Postman can't resize images. ChatGPT also needs each game's id and current details, or it can't know what to fix.

## Options considered

### Option 1: Add an update mode to the batch add route

`POST /api/v1/games/batch` with a `"mode": "update"` flag, or treating a game that has a `game_id` as an update, inside the same parser, runner, and `batch_add_game` function.

**Pros**:

- One route, one runner, one function to keep in step.
- Postman needs no new request.

**Cons**:

- Breaks spec 0020's rule that the add route never changes existing details: a stray `game_id` or flag in an add body would overwrite a game.
- The two flows differ in nearly every rule (email and owners vs none, create vs overwrite, name lookup vs id), so the shared code fills with branches.
- The add function is already large; mixing in overwrite paths makes its pgTAP tests and race branches harder to reason about.

### Option 2: A separate update route with its own service role function (chosen)

`POST /api/v1/games/batch-update` and `public.batch_update_game`, reusing the batch key check, the field helpers, and the cover upload helpers, with partial overwrite decided by which keys are present.

**Pros**:

- The add route's guarantee stays untouched; the overwrite is opt in by URL.
- Each game is one transaction in the database, with the merged checks, the review reset, and the history row together.
- Reuses most of the hard parts (key compare, base64 and cover checks, upload naming, removal on failure, Postman scripts).

**Cons**:

- A second route, runner, and function to maintain, with some duplicated shape between them.
- One more SQL function with `security definer`, which needs careful grants and tests.

### Option 3: Reuse `admin_update_game` from the route

Call the Review editor's function from the route, after loading the full saved game and merging the sent keys in TypeScript.

**Pros**:

- No new SQL function; the editor's rules and history format are reused exactly.

**Cons**:

- It requires an admin session (`private.is_admin()` and `auth.uid()`), which the route doesn't have; it would need a fake session or a bypass.
- It refuses reviewed games (`reviewed`), so every update would need an unmark step first.
- It always takes the owner list, so the route would have to read and resend owners and could race with an edit in Review.

### Option 4: ChatGPT writes SQL for the SQL editor

The prompt asks ChatGPT for `update` statements, as the old tagging prompt did, and you run them in the Supabase SQL editor.

**Pros**:

- No new code at all.

**Cons**:

- No checks: a wrong slug, an out of range number, or a typo in a `where` clause changes or breaks data silently.
- No edit history, no move to To review, no cache clear, and no cover upload.
- Running AI written SQL against the real database is the kind of shortcut that eventually costs a restore.

## Rationale

Option 2 is the only one that keeps both promises at once: the add route never overwrites, and the update route always records and queues what it changes. It also puts each game's merge, checks, review reset, and history row in a single database transaction (the old cover's move to the recycle bin follows the commit, as in the Review editor), which is what makes a retry or a partial failure safe. Option 3 looks cheaper but fights the editor function's assumptions (an admin session, unreviewed games only, a full owner list), so the workarounds would cost more than a focused function. Option 1 saves a route but turns a strict create path into a mixed one, which is where accidental overwrites come from. Option 4 skips every guard the app has.

Key presence decides what changes, because ChatGPT will often answer only part of a game. Leaving a key out keeps the saved value, `null` or `""` clears text and numbers (your choice), and `[]` clears a tag group while `null` keeps it. The last split is my call: ChatGPT writes `null` for "I don't know" far more often than it means "remove every mechanic", and an empty list is an unmistakable intent. Runner up: `null` clears tag groups too, which is more uniform but wipes tags on a common ChatGPT habit.

You chose to drop unknown slugs with a warning instead of failing the game. The added rule that a non empty list with no known slug keeps the saved group (`group_kept`) protects against the one case where that choice would wipe a group. Covers replace only and never remove, so a stray `null` can't delete art; removal stays in the Review editor.

Smaller calls made here:

- **Route name** `POST /api/v1/games/batch-update`: reads clearly in Postman and logs. Runner up: `PATCH /api/v1/games/batch`, more REST like but easy to confuse with the add request in the collection.
- **Function input as `jsonb`** of present keys: the only clean way to tell "left out" from "set to null" in one SQL call. Runner up: a boolean "sent" flag per column, which doubles the argument list.
- **A pre read of `id, name`** in the runner before uploads: gives `not_found` without uploading and gives the saved name for the cover file name. Runner up: uuid file names, which lose the readable names batch add uses.
- **Tint with a new cover** follows the Review editor (no valid tint means null), not the batch add fill (keep the old tint), because the old tint was picked from the old art.
- **History row** has `edited_by` null and no new column: no history screen exists yet, so there is nothing to label. Runner up: an `edited_via` column, listed as a follow up with the history view.
- **Details route without paging**: the shelf holds hundreds of games, so one answer of well under 1 MB is fine and keeps the Postman step to one click. Runner up: paging by `after_id`, deferred until the shelf is much bigger.
- **Gap rule for `missing=true`** leaves out themes, because the prompt allows 0 themes; a game with no theme isn't missing anything.
- **The ChatGPT prompt lives in the guide and the workbench**, not in the app, because the whole loop runs outside the app (Postman), like the add flow.
