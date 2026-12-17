# 0023. Batch update games through an API for Postman

**Date**: 2026-12-12
**Status**: In Progress

## Update: 2026-12-16

- Two games may share a Chinese name (migration `20261216090000_shared_name_zh.sql`): the unique index is gone, and only the English name (and BGG id) must be unique. `name_zh_taken` is removed.

## Summary

You can add games in bulk today (spec 0020), but you can't fix their details in bulk: the add API never touches a game that already exists. This spec adds a second API, `POST /api/v1/games/batch-update`, that overwrites the details you send (text, numbers, feel, theme and mechanic tags, and the cover) on games you pick by `game_id`. A game that really changed goes back to To review, so you still check every change by eye. A read API, `GET /api/v1/games/details`, gives you each game's current details to paste into ChatGPT. A guide, a ChatGPT prompt, a cover workbench page, and Postman requests make the whole loop run from Postman with the same key as batch add.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Requirements

**User stories**:

- As the super admin, I want to send ChatGPT's corrected details for up to 10 games in one Postman request, so that I can fill in mechanics, themes, feel, play time, and Chinese descriptions without opening the Review editor once per game.
- As the super admin, I want to pull the current details of the games that still have gaps, so that ChatGPT only fixes what is missing and I know which ids to send.
- As the super admin, I want every changed game to land in To review, so that nothing ChatGPT wrote goes live without my check.

**Acceptance criteria**:

- **AC-1**: Both new routes, `POST /api/v1/games/batch-update` and `GET /api/v1/games/details`, use the batch key exactly as spec 0020 AC-1 does (`batchKeyFailure`): `503 {"error":"batch_api_off"}` when `BATCH_API_KEY` is missing or shorter than 32 characters, `401 {"error":"unauthorized"}` for a missing or wrong `Authorization: Bearer <key>`. Any other method answers `405` with an `Allow` header (`methodNotAllowed`). No CORS.
- **AC-2**: The update body is a JSON object `{ "dry_run"?: boolean, "games": [ ... ] }`. Checks run in the order 503, 401, 413, 400. A body over 4,000,000 bytes (by `Content-Length` or by the text read) answers `413 {"error":"payload_too_large"}`. Bad JSON, a body that is not an object, `dry_run` that is not true, false, null, or missing, `games` that is not an array, an empty array, or more than 10 games answer `400 {"error":"invalid_request","message":"..."}`. There is no `email`; an `email` key is ignored like any unknown key.
- **AC-3**: Each game object needs `game_id`: a JSON whole number or a string of digits (trimmed), 1 to 9007199254740991. Missing, blank, or anything else fails that game with `invalid_fields` and `fields.game_id` = `gameIdRequired` (missing or blank) or `notWholeNumber` (any other bad value). Every other key changes the game only when it is present in the object; a key that is left out keeps the saved value. Unknown keys (for example ChatGPT's `no`) are ignored.
- **AC-4**: Text and number keys, when present: `name` must pass the Add form rules (`validateNewGame`: required, at most 200 characters, at least one letter or digit), so `null` or `""` fails with `nameRequired`. `name_zh` (1 to 200 characters after trimming, with a letter or digit), `description` (Add form limit), and `description_zh` (at most 4000 characters) are trimmed; `null`, `""`, or only spaces clears the field (saved as null). `players_min`, `players_max` (1 to 99), `play_time_min`, `play_time_max` (1 to 1440) take a JSON whole number or a string of digits; `null` or `""` clears; anything else fails with `notWholeNumber`, and out of range fails with the Add form codes (`playersWhole`, `playTimeWhole`). A text key holding a non string fails with `notString`. The field codes are the batch add codes (spec 0020 AC-3): `nameRequired`, `nameLong`, `nameSymbols`, `descriptionLong`, `nameZhLong`, `nameZhSymbols`, `descriptionZhLong`, `playersWhole`, `playTimeWhole`, `playersOrder`, `playTimeOrder`, `notWholeNumber`, `notString`, `tooManyCategories`, plus `gameIdRequired` (AC-3). Key presence is tested with `Object.hasOwn(game, key)`, so a key holding `null` is present and a key left out is not.
- **AC-5**: Min and max are checked after merging: a sent value is compared with the other end's saved value when only one end is sent (sending `players_max: 3` to a game saved with `players_min: 4` fails with `fields.players_max` = `playersOrder`; the same for play time with `playTimeOrder`). Nothing changes on that game.
- **AC-6**: Tag keys `feels`, `themes`, `mechanics`, when present as an array, replace that whole group with the sent slugs (trimmed, lowercased, deduplicated, blanks dropped). `[]` clears the group. `null` keeps the group as saved (ChatGPT's way of saying it doesn't know). A non array, or an item that is not a string, fails with `notString`; more than 30 items fails with `tooManyCategories`. A slug not in the fixed list is dropped and reported as the warning `{"code":"unknown_categories","slugs":[...]}`, one flat list of `"<group>:<slug>"` strings (for example `"mechanics:deck-builder"`), the same format batch add uses. When a sent list was not empty but none of its slugs exist, the group keeps its saved tags and the result carries `{"code":"group_kept","group":"mechanics"}` (or `feels`, `themes`), so a typo never wipes a group. There is no count rule (exactly 1 feel and so on); that stays a prompt rule.
- **AC-7**: `cover_base64`, when it holds a valid cover (the batch add rules: standard base64 with an optional `data:image/...;base64,` prefix, WebP or JPEG by its bytes, at most 150 KB), replaces the cover. Missing, `null`, `""`, or only spaces keeps the current cover; the API can't remove a cover (that stays in the Review editor). Text that is not valid base64, or bytes that are not WebP or JPEG within 150 KB, fails the game with `cover_invalid`. The new file is uploaded to the `covers` bucket root, named after the game's name after this update (the sent `name`, else the saved one), with the batch add naming rule (`coverSlug`, `-2` up to `-20`, then a uuid, never overwriting; spec 0020 AC-9). A name with no Latin letter or digit (Chinese only) gets a uuid file name, which is accepted. The saved name comes from the runner's pre read, which takes no lock; if the game is renamed between that read and the save, the file carries the older name, which is accepted. Renaming a game without a new cover keeps its current file name. After the save commits, the old file (if any) goes to the recycle bin exactly as the Review editor's `trashCover` does it: insert a `cover_trash` row (`trashed_by` null), then move the file from `covers` to the `covers-trash` bucket; if the move fails, delete that `cover_trash` row and log it. The daily purge then deletes it from `covers-trash`. This step runs after the database transaction, so a failure here leaves the old file in `covers` unused (logged, accepted) and never changes the game result.
- **AC-8**: `cover_tint` counts only with a new cover: a valid `#rrggbb` (any case, saved lowercase) becomes the tint; with a new cover and no valid tint the tint is saved as null (the Review editor's rule), and an invalid tint adds the warning `tint_ignored`. A tint sent without a new cover changes nothing and adds `tint_ignored`.
- **AC-9**: The same `game_id` twice in one request: the first runs, every later one fails with `duplicate_game_id` before any lookup. A `game_id` with no game fails with `not_found`, and no file is uploaded for it.
- **AC-10**: A new `name` whose normalized form (`games.name_normalized`) belongs to another game fails with `name_taken` and `existing_game_id`. A Chinese name may be shared. Changing only the case or punctuation of the game's own name is allowed. A unique clash in a race (another writer took the name in between) gives the same result, and nothing is written.
- **AC-11**: A game that passes is compared with its saved row. When at least one value really differs (text compared after trimming, tag groups as sets, a new cover always counts), the API in one transaction: updates the changed columns and tag links, sets `reviewed_at` and `reviewed_by` to null (the game moves to To review), and writes one `game_edits` row with `edited_by` null, `game_name` = the name after the update, and `changed`, `before`, `after` holding only the keys that changed, using the Review editor's keys and shapes (`name`, `name_zh`, `description`, `description_zh`, `players_min`, `players_max`, `play_time_min`, `play_time_max`, `cover_path`, `cover_tint`, tag groups as sorted slug arrays under `feels`, `themes`, `mechanics`) plus `reviewed` (the `reviewed_at` value before and after) when the game was reviewed. Tag groups are compared as id sets, then written to `before` and `after` as sorted slug arrays by joining the ids to the list tables. The result is `"status":"updated"` with `"changed":[...]`, the same key list as the `game_edits` row (so it includes `reviewed` when the game was reviewed). The API updates reviewed and unreviewed games alike; if the Review editor saves the same game at nearly the same time, both lock the row in turn and the last save wins. When nothing differs, nothing is written, the reviewed status stays, and the result is `"status":"unchanged"`.
- **AC-12**: Games run one by one in array order and each game is all or nothing: a failed game writes no row and keeps no uploaded file (an upload whose save fails or is not used is removed straight from `covers`, as in spec 0020 AC-9; a failed removal, or a crash between upload and save, leaves an unused public file, which is logged where possible and accepted). The old cover's move to the recycle bin (AC-7) happens after the commit and can't undo it. Later games still run.
- **AC-13**: After access and shape pass, the answer is `200` even if every game failed: `{ "dry_run": bool, "summary": { "updated", "unchanged", "failed" }, "results": [ { "index", "game_id"?, "name", "status", "changed"?, "error"?, "fields"?, "existing_game_id"?, "warnings": [] } ] }`. `results[i]` belongs to `games[i]`. `game_id` is present whenever it parsed. `name` is the game's name after the update for `updated` and `unchanged`, the saved name for a failed game that was found, the sent `name` otherwise, else `""`. A result has `error` exactly when `status` is `failed`. Error codes: `invalid_fields`, `cover_invalid`, `duplicate_game_id`, `not_found`, `name_taken`, `name_zh_taken`, `upload_failed`, `save_failed`. Warnings (`unknown_categories`, `group_kept`, `tint_ignored`) never change the status.
- **AC-14**: `"dry_run": true` runs every check (key, shape, fields, cover bytes, the game lookup, name clashes, the merged order check, unknown slugs, and whether anything would change) and returns the statuses and `changed` lists the real run would give. It uploads nothing, writes no row, takes no row lock, and clears no cache.
- **AC-15**: After a real run in which any game was `updated`, the route calls `revalidateGamesFromRoute()` once, so home, shelf, and the game sheet show the change on the next views.
- **AC-16**: Logs: one line per request (`[batch-update] route=/api/v1/games/batch-update dry_run=... games=N updated=N unchanged=N failed=N ms=N`) and one line per failed game (index, error code, and a storage or database code if any). Never the key, base64, or game text. The details route logs only a failure code.
- **AC-17**: `GET /api/v1/games/details` answers `200` with `Cache-Control: no-store` and `{ "games": [ { "game_id", "name", "name_zh", "description", "description_zh", "players_min", "players_max", "play_time_min", "play_time_max", "feels", "themes", "mechanics", "has_cover", "reviewed", "bgg_id" } ] }`, ordered by `game_id`. Tag groups are slug arrays in each list's `position` order; `has_cover` is `cover_path is not null`; `reviewed` is `reviewed_at is not null`; `bgg_id` is `source_id` as a number when `source_provider` is `bgg` and `source_id` is all digits, else null. The rows come from one read of `games` with the three tag links embedded (PostgREST resource embedding), filtered by `.in("id", ids)` when `ids` is given. With no query it returns every game. `?ids=12,15,20` returns only those ids (whole numbers, comma separated, spaces allowed, at most 200; unknown ids are simply absent); a bad list answers `400 {"error":"invalid_request","message":"..."}`. `?missing=true` keeps only games with a gap: `name_zh`, `description`, `description_zh`, or any of the four numbers null, no feel, no mechanic, or no cover (themes are left out of the rule, since 0 themes is valid). Both filters can be combined. Any other `missing` value than `true` or `false` answers `400`.
- **AC-18**: With no UI change, an updated game shows on the To review tab of the Review page. The `game_edits` row is stored for a later history view (the app has no screen that shows `game_edits` today). The "Via form" badge stays as it is: it marks games batch add created (`added_via = 'batch'`), not updates.
- **AC-19**: Docs for the manual loop live in `docs/automation/002-Batch Update Games/`: `002-Batch Update Games.md` (the flow, one time setup, the ChatGPT prompt in full, the body shape, Postman steps, statuses and errors, troubleshooting), and `batch-update-workbench.html`, a separate page modeled on the add workbench (paste the details JSON, copy the ChatGPT prompt, paste ChatGPT's JSON and check it, add optional covers per `game_id` shrunk to WebP at most 150 KB with a tint, build bodies of at most 10 games under 4 MB with `"dry_run": {{dry_run}}`). The existing Postman collection in `docs/automation/001-Batch Add Games/postman/` gains two requests, "Game details" and "Batch update games", with the same `dry_run` guard pre request script and a test script that prints the summary. No email or key is saved in any file.

## Decision

**Chosen option**: Option 2: a separate update route with a service role database function, partial overwrite by key presence.

Add `POST /api/v1/games/batch-update` beside the batch add route, backed by a new `security definer` function `public.batch_update_game` that only the service role may run, plus `GET /api/v1/games/details` for the prompt input. Reuse the batch key, the parser helpers, the cover upload helpers, and the Postman setup from spec 0020.

**Implementation skills**: `supabase` (`supabase/agent-skills`, `.claude/skills/supabase/`) · `supabase-postgres-best-practices` (`supabase/agent-skills`, `.claude/skills/supabase-postgres-best-practices/`)

## Feature design

**Data model sketch**:

No new table or column. The function writes rows that already exist:

| Table | Change | Notes |
|---|---|---|
| `games` | update of `name`, `name_zh`, `description`, `description_zh`, `players_min`, `players_max`, `play_time_min`, `play_time_max`, `cover_path`, `cover_tint`, and `reviewed_at`, `reviewed_by` set to null | Only changed columns differ. The unique index `games_name_normalized_key` backs AC-10. The existing checks on players and play time ranges stay as a final guard. `guard_game_update` lets the function through, since it does not run as `authenticated` (the same path `private.batch_existing` uses). |
| `game_feels`, `game_themes`, `game_mechanics` | delete the links not in the new set, insert the new ones (`on conflict do nothing`) | Only for a group that was sent and changed. Slugs map to ids through `feels`, `themes`, `mechanics`. |
| `cover_trash` | one insert (`path` = old `cover_path`, `game_id`, `trashed_by` null), by the runner after the function commits | Only when a cover was replaced and the game had one. Followed by the move to the `covers-trash` bucket; the row is deleted if the move fails (AC-7). `trashed_by` is already nullable. |
| `game_edits` | one insert, `edited_by` null | Written directly by the function (not `private.write_game_edit`, which needs an admin session), as `private.batch_existing` does. Not shown in any UI yet. |
| `game_batch_submissions` | none | Its trigger fires only when `reviewed_at` goes from null to a value; this API only sets it to null. |

New function `public.batch_update_game(p_game_id bigint, p_fields jsonb, p_cover_path text, p_cover_tint text, p_dry_run boolean) returns jsonb`, `language plpgsql`, `security definer`, `set search_path = ''`. `revoke all ... from public, anon, authenticated`; `grant execute ... to service_role`. `p_fields` holds only the keys the request sent (already checked and normalized by the parser), in snake_case: text and numbers as JSON values or JSON null, tag groups as arrays of slugs (never ids; a group sent as `null` is left out of `p_fields` by the parser). The answer always carries `unknown_categories` (`"<group>:<slug>"` strings) and `kept_groups` (group names); the runner turns them into the `unknown_categories` and `group_kept` warnings. An `updated` answer also carries `old_cover_path` (the saved `cover_path` before the update, or null) when `p_cover_path` was set. Steps:

1. Read the game (`for update` unless `p_dry_run`). Not found: `{status:'failed', error:'not_found'}`.
2. Build the new values: a key in `p_fields` sets that column (trimmed text, blank to null); a missing key keeps the saved value. For each tag group in `p_fields`, map slugs to ids; unknown slugs go to `unknown_categories`; a non empty list with no known slug keeps the saved set and adds the group to `kept_groups`.
3. Merged order check: `players_min <= players_max` and `play_time_min <= play_time_max` when both are set. A failure returns `{status:'failed', error:'invalid_fields', fields:{<the sent key>: 'playersOrder' | 'playTimeOrder'}}` (the sent key is `players_max` when both ends were sent).
4. Name clash: when the new name differs from the saved one, look for another game with the same normalized value. A hit returns `name_taken` with `existing_game_id`.
5. Compare and build `changed`, `before`, `after` as AC-11 describes: tag groups compared as sorted id arrays, then turned into sorted slug arrays by joining the ids to `feels`, `themes`, `mechanics` (as `admin_update_game` does). A cover counts as changed when `p_cover_path` is not null. Nothing changed: `{status:'unchanged', game_name, unknown_categories, kept_groups}`.
6. Dry run stops here and returns `{status:'updated', game_name, changed, unknown_categories, kept_groups}`.
7. Otherwise, inside a `begin ... exception when unique_violation` block: update `games` (including `reviewed_at = null, reviewed_by = null`), replace changed tag links, insert `game_edits`. A unique clash rolls the block back; the function reads the index name with `get stacked diagnostics ... constraint_name` (as `batch_add_game` does) and returns `bgg_id_taken` for `games_bgg_id_key`, else `name_taken`, with `existing_game_id` looked up again, and nothing written. Return `{status:'updated', game_name, changed, unknown_categories, kept_groups, old_cover_path}`.

**State transitions**:

Review state of a game: reviewed or unreviewed. `updated` (any real change) → unreviewed (To review). `unchanged` → no transition. "Looks right" in Review → reviewed, as today.

**API surface**:

| Endpoint | Method | Key inputs | Key outputs | Auth | Key errors |
|---|---|---|---|---|---|
| `/api/v1/games/batch-update` | POST | `dry_run`: boolean (opt), `games[]` (req, 1 to 10): `game_id` (req), `name`, `name_zh`, `description`, `description_zh`, `players_min`, `players_max`, `play_time_min`, `play_time_max`, `feels[]`, `themes[]`, `mechanics[]`, `cover_base64`, `cover_tint` (all opt) | `dry_run`, `summary {updated, unchanged, failed}`, `results[] {index, game_id, name, status, changed, error, fields, existing_game_id, warnings}` | `Authorization: Bearer <BATCH_API_KEY>` | 503 `batch_api_off`, 401 `unauthorized`, 413 `payload_too_large`, 400 `invalid_request`, 500 `server_error`; per game codes in AC-13 |
| `/api/v1/games/details` | GET | `ids`: comma list (opt, at most 200), `missing`: `true` or `false` (opt) | `games[] {game_id, name, name_zh, description, description_zh, players_min, players_max, play_time_min, play_time_max, feels, themes, mechanics, has_cover, reviewed, bgg_id}` | same bearer key | 503, 401, 400 `invalid_request`, 500 `server_error` |
| `public.batch_update_game` | RPC (service role only) | `p_game_id`, `p_fields jsonb`, `p_cover_path`, `p_cover_tint`, `p_dry_run` | `{status, game_name, changed, error, fields, existing_game_id, unknown_categories, kept_groups}` | `service_role` grant | `authenticated` and `anon` refused |

Example update body (what ChatGPT produces and the workbench wraps):

```json
{
  "dry_run": {{dry_run}},
  "games": [
    {
      "game_id": 42,
      "description_zh": "玩家轮流出牌……",
      "play_time_min": 20,
      "play_time_max": 30,
      "feels": ["party-games"],
      "themes": [],
      "mechanics": ["bluffing", "set-collection"]
    }
  ]
}
```

**Value sourcing**:

| Action | Value produced / displayed | Source |
|---|---|---|
| update | which game to change | `games[i].game_id` input |
| update | new text and numbers | the present keys of `games[i]`, checked by the parser |
| update | values for keys left out | the saved `games` row |
| update | the other end for the min and max check | the saved `players_*` / `play_time_*` when not sent |
| update | tag ids | slugs in the input mapped through `feels`, `themes`, `mechanics` (`slug` column) |
| update | cover file name | `coverSlug(sent name ?? saved name)`; the saved name comes from one pre read `select id, name from games where id in (...)` in the runner |
| update | new `cover_path` | the path the upload used |
| update | new `cover_tint` | valid `cover_tint` input, else null (only with a new cover) |
| update | old cover to trash | `old_cover_path` in the function's answer (the saved `games.cover_path` read under the row lock) |
| update | warnings `unknown_categories`, `group_kept` | the function's `unknown_categories` and `kept_groups`; `tint_ignored` from the parser |
| update | `reviewed_at`, `reviewed_by` | set to null on any change |
| update | `game_edits.before` `reviewed` | saved `games.reviewed_at` |
| update | `game_edits.edited_by` | null (no member session) |
| update | `game_edits.game_name` | the name after the update |
| update | result `name` | function's `game_name`, else the pre read saved name, else the sent `name`, else `""` |
| update | `existing_game_id` | the other game's id found by `name_normalized` / `name_zh_normalized` |
| update | `changed` list | the function's comparison |
| details | every field | `games` columns; tag slugs from the link tables joined to the lists, ordered by `position` |
| details | `has_cover`, `reviewed` | derived from `cover_path`, `reviewed_at` |
| details | `bgg_id` | `games.source_id` as a number when `source_provider = 'bgg'` and it is all digits, else null |
| details | the `missing` filter | derived from the columns and tag links per AC-17 |

**Key invariants**:

- A key left out of a game object never changes that column. Only `[]` clears a tag group; `null` on a tag group keeps it.
- The update API never removes a cover, never changes owners, `added_by`, `added_via`, the BGG link, or marks a game reviewed.
- Every real change moves the game to To review and writes exactly one `game_edits` row; no change writes nothing.
- A game is all or nothing: its columns, tag links, review reset, and history row commit together or not at all. The old cover's recycle bin step follows the commit and never changes the result.
- The update API and the Review editor lock the game row in turn; the last save wins.
- No two games share a normalized English name (unique index, checked first for a clean error).
- An uploaded file is used by the game row or removed; a file is never overwritten.

**Security model**:

- Only a holder of `BATCH_API_KEY` (you, from Postman or n8n) can call either route. The key is compared in constant time (`batchKeyState`). Same key, same power level as batch add, which already creates games and changes covers.
- Routes use the admin client (`createAdminClient`), allowed in `route.ts`. The runner and the details reader take the client as a parameter (type only), as `batch-run.ts` does.
- `public.batch_update_game` is `security definer` with an empty `search_path`, and only `service_role` may run it. Members, admins in the browser, and visitors cannot call it.
- No member data is read or returned. The details route returns only game data that is already public on the shelf, plus `reviewed` and `has_cover`.
- No rate limit beyond the key: the routes are not public (401 without the key), and a request is capped at 10 games.

**Configuration required**:

- No new variable. `BATCH_API_KEY` (spec 0020) already turns both routes on. Postman uses the existing `base_url`, `batch_key`, and `dry_run` environment variables.

**Critical test scenarios**:

- Happy path: a reviewed game gets `description_zh`, play time, and three tag groups; the result is `updated` with those keys plus `reviewed` in `changed`, the game is on To review, and one `game_edits` row exists with `edited_by` null, tag groups as sorted slug arrays, and the `reviewed` key. Verifies **AC-3**, **AC-4**, **AC-6**, **AC-11**, **AC-18**.
- Partial overwrite: sending only `mechanics` leaves every other column and group untouched. Verifies **AC-3**, **AC-6**.
- Clear: `name_zh: null` and `themes: []` clear them; `feels: null` keeps feels. Verifies **AC-4**, **AC-6**.
- Unchanged: sending the saved values again returns `unchanged` and the game stays reviewed. Verifies **AC-11**.
- Unknown slug: `mechanics: ["bluffing", "deck-builder"]` saves `bluffing` with an `unknown_categories` warning; `mechanics: ["deck-builder"]` keeps the saved mechanics with `group_kept`. Verifies **AC-6**.
- Cover replace: a valid WebP replaces the cover, the file is named after the game, the old file is moved to `covers-trash` with a `cover_trash` row (and the row is removed when the move fails), and the tint follows AC-8. A blank `cover_base64` keeps the cover. Verifies **AC-7**, **AC-8**.
- Merged order: `players_max: 3` on a game with `players_min: 4` fails with `playersOrder` and changes nothing. Verifies **AC-5**, **AC-12**.
- Clash: renaming to another game's name fails with `name_taken` and that game's id; any uploaded cover is removed. Verifies **AC-10**, **AC-12**.
- Ids: an unknown id fails `not_found` with no upload; a repeated id fails `duplicate_game_id`. Verifies **AC-9**.
- Partial failure: a batch of one bad cover, one bad number, and one good game gives `cover_invalid`, `invalid_fields`, `updated`, and only the good game changed. Verifies **AC-12**, **AC-13**.
- Dry run: same statuses and `changed`, no row, no file, no cache clear. Verifies **AC-14**.
- Details: `?missing=true` returns only games with a gap; `?ids=1,x` answers 400; tag slugs come in position order. Verifies **AC-17**.
- Auth/permission: no key gives 401, a short configured key gives 503, and `authenticated` calling `batch_update_game` is refused. Verifies **AC-1**.

## Build plan

Tracer Bullet: one game with one text field goes through key, route, function, and table first; then the strands thicken.

- [x] 1. Migration `supabase/migrations/20261213100000_batch_update_game.sql`: `public.batch_update_game` with every path (not found, merge, tag mapping with unknown and kept groups, merged order check, both clashes and the race branch with `constraint_name`, change detection, To review, `game_edits` with slug arrays, `old_cover_path`, dry run), granted to `service_role` only. Regenerate `database.types.ts`. pgTAP file `supabase/tests/database/17_batch_update_game.test.sql`, run as `service_role`: update, partial, clear, unchanged, unknown and kept groups, merged order, `name_taken`, `name_zh_taken`, `not_found`, cover replace returning `old_cover_path`, the `game_edits` shape with `reviewed`, dry run writing nothing, `authenticated` refused. Satisfies **AC-5**, **AC-6**, **AC-9**, **AC-10**, **AC-11**, **AC-14**.
- [x] 2. Thin thread: `src/app/api/v1/games/batch-update/route.ts` with `batchKeyFailure`, a minimal parse of `game_id` plus `description_zh`, the RPC call, the response shape, and `revalidateGamesFromRoute()` on any `updated`. Satisfies **AC-1**, **AC-13**, **AC-15**.
- [x] 3. The full parser `parseBatchUpdateRequest` in `src/lib/games/batch-update.ts` (pure, Vitest beside it). New code, because `parseBatchGame` treats the whole object and folds `null` into `""`: test each key with `Object.hasOwn`, then check only the present keys. Reuse `slugList`, `decodeCover`, `isTint`, and the limits (export them from `batch.ts`), and reuse `validateNewGame` per field by passing the sent value with safe stand ins for the rest (name `"x"`, numbers and description `""`) and keeping only the errors of the sent keys. Covers: body cap, shape, 10 game limit, `game_id`, every field rule and code from AC-4, the in request order check when both ends are sent, tag `null` left out of `p_fields`, `duplicate_game_id`, and the tint rule. Satisfies **AC-2**, **AC-3**, **AC-4**, **AC-6**, **AC-7**, **AC-8**, **AC-9**.
- [x] 4. The runner `updateGamesBatch` in `src/lib/games/batch-update-run.ts` (Vitest with a fake client): one pre read of `id, name` for the request's ids, `not_found` before upload, cover upload reusing `uploadCover`, `coverSlug`, `removeFile` (export them from `batch-run.ts`), the RPC per game in order, removal of unused uploads, the old cover to the recycle bin after an `updated` answer with `old_cover_path` (move `trashCover` from `src/app/[locale]/admin/review/actions.ts` into `src/lib/games/cover-trash.ts`, taking the admin client and a nullable `trashedBy`, and use it from both places), warnings from the function's answer, results and summary. Satisfies **AC-6**, **AC-7**, **AC-9**, **AC-12**, **AC-13**.
- [x] 5. Dry run through route and runner: no upload, no lock, no cache clear. Satisfies **AC-14**.
- [x] 6. Logging with the `[batch-update]` tag: one line per request, one per failed game. Satisfies **AC-16**.
- [x] 7. Details: a pure builder in `src/lib/games/details-export.ts` (parse `ids` and `missing`, shape rows, apply the gap rule; Vitest), and `src/app/api/v1/games/details/route.ts` reading through the admin client with `no-store`. Satisfies **AC-1**, **AC-17**.
- [x] 8. A local end to end check (a short Vitest calling the route handlers against the local stack, or by hand in Postman on `local`): happy path, unchanged, partial failure, cover replace (old file in `covers-trash`), and the game showing on To review with its `game_edits` row stored. Satisfies **AC-11**, **AC-12**, **AC-18**.
- [x] 9. Docs: `docs/automation/002-Batch Update Games/002-Batch Update Games.md` with the ChatGPT prompt, `batch-update-workbench.html`, and the two Postman requests added to `docs/automation/001-Batch Add Games/postman/batch-add-games.postman_collection.json`. Satisfies **AC-19**.

## Consequences

**Positive**:

- You fix gaps in bulk from Postman, with the same key and environment you already use for batch add.
- Every change still passes your eye in To review, and a before and after is stored in `game_edits` for a future history view.
- The add API keeps its promise of never touching existing details (spec 0020); the overwrite lives in its own route, so a retry of an add body can't change a game.

**Negative / tradeoffs**:

- Whoever holds `BATCH_API_KEY` can now overwrite any game's details and cover, not only add games. Keep the key in Vercel and the Postman environment only.
- `null` means "clear" for text and numbers but "keep" for tag groups. That is deliberate (it matches how ChatGPT writes unknowns) but it is one more rule to remember; the prompt and guide spell it out.
- Dropping unknown slugs with a warning means a group can end up with fewer tags than ChatGPT meant; read the warnings in the Postman test output before the real run.
- There is no screen for the edit history yet, so in Review you see the new values but not what they replaced. You compare against your Postman dry run output or the details JSON you pulled.
- Moving the old cover to the recycle bin happens after the save, so a failed move leaves an unused file in `covers` (logged).
- The details route returns every game in one answer with no paging. At the shelf's size (hundreds of games, about 1 KB each) that is fine; past a few thousand games it would need paging.

**Neutral**:

- A second workbench page now sits beside the add one; changes to the cover shrinking code need to be made in both.
- `batch.ts` and `batch-run.ts` export a few more helpers for reuse; their behavior does not change.

## Follow-up

- [ ] After this ships, add the new routes, the function, and the `null` rules to `src/lib/games/` notes or root `AGENTS.md` through /sync.
- [ ] An edit history view on the Review page that reads `game_edits` (none exists today); if it should tell Postman updates apart from form adds, add an `edited_via` value then (a later spec).
- [ ] If the shelf grows past a few thousand games, add paging to `GET /api/v1/games/details`.
