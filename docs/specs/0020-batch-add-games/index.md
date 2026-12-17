# 0020. Batch add games through an API for n8n

**Date**: 2026-12-03
**Status**: In Progress

## Update: 2026-12-16

- Two games may share a Chinese name (migration `20261216090000_shared_name_zh.sql`): the unique index is gone, and only the English name (and BGG id) must be unique. `name_zh_taken` is removed.
- A name still in the recycle bin (`cover_trash`) counts as taken, and every cover is uploaded with a 30 day `cacheControl`. Resized covers are cached for 30 days, the same time the bin keeps a file, so a reused name can never show an old picture. If the bin can't be read, the cover gets a `<uuid>` name (AC-9).

## Update: 2026-12-05

- A batch cover is named after the game, in the style of the seeded covers: `Pinocchio` → `pinocchio.webp`. A taken name tries `-2`, `-3` up to 20 times and never overwrites; a name with no Latin letter or digit (Storage refuses non ASCII keys), or no free name, gets `<uuid>` as before (AC-9).
- Covers now come from BoardGameGeek (BGG) through its official XML API, not from an AI image model. n8n finds the game on BGG with a VPN on, downloads the box art, shrinks it, and sends it as before. A game BGG doesn't know gets no cover.
- New optional `bgg_id` per game (AC-18). A new game with it is linked to BGG (`source_kind lookup`, `source_provider bgg`), the same link spec 0018 uses, and the batch finds an existing game by BGG id before its name. A cover fill can also link an unlinked game.
- A game linked to BGG shows "Powered by BGG" and a "View on BGG" link on its game sheet (AC-19).
- The n8n guide (AC-17) swaps the image model steps for the BGG search, details, and download steps.

## Update: 2026-12-03

- Cross check fixes: `security definer` functions (`game_edits` is closed to `service_role`), member found once per request, checks before lookups, exact number and base64 rules, Chinese name symbol rule, error code list.
- Cover fill keeps the old tint when none is sent, uses `where cover_path is null`, and logs only changed fields. Dry run remembers names within a batch.
- The submission email is deleted when the game is marked reviewed. Logs hold only error codes. The key is set for Production only.

## Summary

Members type a list of board game names into a Google Form. n8n picks up each answer, has an AI agent write the details, finds the game on BoardGameGeek (BGG) through BGG's official XML API (with a VPN, since BGG is blocked in Malaysia), downloads and shrinks the real box art, and sends up to 10 games in one request to a new API (`POST /api/v1/games/batch`), each with its BGG id when found. The API finds the member by the form's email, saves each game in its own transaction (a group of database writes that succeed or fail together), adds the member as owner, links new games to BGG, and answers with a result per game. Every new game lands unreviewed with a small "Via form" label in your Review page, so you check the AI written text and the matched cover before approving. A game linked to BGG credits BGG on its game sheet. The core logic is shared code, so a website batch add can reuse it later.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Requirements

**User stories**:
- As a member, I want to list the games I own in a Google Form, so that they show up on the shelf without me filling a form per game.
- As the admin, I want n8n to send those games to the app with one request per batch, so that the flow is easy to set up and to debug.
- As the admin, I want every batch game to wait in Review with a clear "Via form" label, so that I check the AI written text and the BGG cover match before approving them.
- As the site owner, I want real box art from BGG with BGG credited where it shows, so that covers look like the games members own and I keep to BGG's terms.
- As the admin, I want a dry run and a category list, so that I can build and test the n8n flow without saving anything.

**Acceptance criteria**:

*Access*
- **AC-1**: `POST /api/v1/games/batch` and `GET /api/v1/categories` need the header `Authorization: Bearer <BATCH_API_KEY>`, compared in constant time (the same time whether the key is close or far off). A missing or wrong key answers `401 {"error":"unauthorized"}` before the body is read. When `BATCH_API_KEY` is unset or shorter than 32 characters, both answer `503 {"error":"batch_api_off"}`. Any other method answers 405, and there are no CORS headers (only n8n calls this, never a browser). Checks run in this order: 503 (off), 401 (key), 413 (size), 400 (shape).

*Request shape*
- **AC-2**: The body is JSON: `{ "email": string, "games": [ ... ], "dry_run"?: boolean }`. A body over 4,000,000 bytes answers `413 {"error":"payload_too_large"}` (checked on `Content-Length` when sent, and again on the text length after reading; Vercel itself refuses bodies over 4.5 MB with its own 413). Text that is not JSON, a missing or malformed `email` (trimmed, at most 254 characters, one `@` with text on both sides), `games` that is not an array, an empty array, or more than 10 games answers `400 {"error":"invalid_request","message":"<what is wrong>"}` and saves nothing.
- **AC-3**: Each game accepts `name` (required), `name_zh`, `description`, `description_zh`, `players_min`, `players_max`, `play_time_min`, `play_time_max`, `feels`, `themes`, `mechanics`, `cover_base64`, `cover_tint`, and `bgg_id` (AC-18). Unknown keys are ignored. A number field counts when it is a JSON whole number or a string of digits (trimmed, so `"4 "` is 4). `""`, `null`, or a missing key means none. Anything else (`4.5`, `"4.0"`, `true`, an array) or a value out of range (players 1 to 99, play time 1 to 1440) is an error. `name`, the players, the play time, and `description` follow the Add form rules (spec 0013 AC-4, `validateNewGame`). `name_zh` is 1 to 200 characters after trimming, with at least one character that is not a space or punctuation (`hasNameCharacter`); blank means none. `description_zh` is at most 4000 characters (blank means none). A game that breaks a rule fails with `invalid_fields` and a `fields` map from snake_case field name to error code. The codes are `validateNewGame`'s codes (`nameRequired`, `nameLong`, `nameSymbols`, `playersWhole`, `playTimeWhole`, `playersOrder`, `playTimeOrder`, `descriptionLong`) plus `nameZhLong`, `nameZhSymbols`, `descriptionZhLong`, `notWholeNumber`, `notString`, and `tooManyCategories`. All field and cover checks (AC-8) run before any database lookup, so a game that fails them changes nothing, even when its name already exists. The other games still go ahead.

*Who owns the games*
- **AC-4**: The API matches `email` (ignoring case) to a member account whose profile is `active`, once per request, before the first game. The same answer holds for every game in the batch. On a match, every created game gets `added_by` = that member, and every created or existing game gets that member as an owner. With no match, or a `disabled` member, games are still saved with `added_by` null and no owner, and each created game gets a `game_batch_submissions` row holding the email. The response says `"member": "matched"` or `"member": "unmatched"`.

*Saving each game*
- **AC-5**: A game whose `bgg_id` (if any) is not linked to any game, whose normalized name (the same rule as `games.name_normalized`) is new, and whose normalized `name_zh` (if any) is not taken, creates one `games` row (`added_via` `batch`, `reviewed_at` null, the given details and tint, and the source per AC-18), its owner row (if matched), its category links, and its cover, all in one transaction. Result: `"status":"created"` with `game_id`.
- **AC-6**: An existing game is found by `bgg_id` first (a game whose `source_provider` is `bgg` and `source_id` is that id), then by normalized name. Finding one changes nothing on that game's details. A matched member becomes an owner (already owning it is harmless). Result: `"status":"owned_existing"` (matched) or `"status":"exists"` (unmatched), with the existing `game_id`. For an existing game, the batch's `name_zh` is ignored. A name that is new but whose normalized `name_zh` matches another game fails with `name_zh_taken` and that game's `existing_game_id`. Two games with the same name in one batch, or a whole batch sent twice (an n8n retry), never create a copy: the later one reads as existing. When another writer inserts the same name or the same BGG id at the same moment, the loser is handled as existing (owner added, cover fill tried); a clash on the Chinese name in that race is `name_zh_taken`.
- **AC-7**: When an existing game has no cover (`cover_path` null) and the batch game brings a valid cover, the API sets `cover_path`, sets `cover_tint` only when the batch sent a valid tint (otherwise the old tint stays), clears `reviewed_at` and `reviewed_by` (the game moves back to To review), and writes one `game_edits` row (`edited_by` null, `changed` listing only the fields that really changed among `cover_path`, `cover_tint`, `reviewed`, where `reviewed` holds the `reviewed_at` value before and after), all in one transaction. The fill is `update ... where cover_path is null`, so two fills at once cannot both win; the loser counts as `cover_filled: false`. The Review edit history must show a `game_edits` row with `edited_by` null (as "Via form") and the `reviewed` key without breaking. The result carries `"cover_filled": true`. When the existing game already has a cover, the uploaded file is removed and `"cover_filled": false`. When the fill wins, the batch sent a `bgg_id`, the game has no source link yet (`source_provider` null), and no other game holds that BGG id, the same transaction also links the game to BGG (`source_kind` `lookup`, `source_provider` `bgg`, `source_id`, `source_url`), and the `game_edits` row lists `source_id` among the changed fields. That way the BGG cover always gets its credit (AC-19). An existing link is never changed.

*Covers*
- **AC-8**: `cover_base64` is optional and may start with a `data:image/...;base64,` prefix, which is stripped. All whitespace (n8n often adds line breaks) is removed. What is left must be standard base64 (`A-Z a-z 0-9 + /`, `=` padding only at the end, length a multiple of 4), checked before decoding, because Node's decoder never throws on junk. The decoded bytes must be real WebP or JPEG (checked on the first bytes, `coverKind`) and at most 153,600 bytes (the decoded size, not the text length). If not, that game fails with `cover_invalid` and nothing of it is saved. The picture is the BGG box art, which n8n downloads and shrinks before sending; the API never resizes and never fetches a picture itself. When n8n finds no BGG match it sends no cover, and the game keeps its tint tile until you add one in the Review editor. No AI image model is used. `cover_tint` is optional: `#rrggbb` in any case, stored lowercase. A tint in any other form is dropped with the warning `tint_ignored`, and a missing tint leaves `cover_tint` null (the tile shows the neutral tint until you replace the cover in the Review editor).
- **AC-9**: A cover is uploaded to the root of the `covers` bucket (no folder, the same as `addGame`) under a name made from the game's `name`: accents dropped, lowercased, every run of characters other than `a-z0-9` one `-`, trimmed, at most 80 characters, plus `.webp` or `.jpg` (`Snow White and the Eleven Dwarfs` → `snow-white-and-the-eleven-dwarfs.webp`). The upload never overwrites (`upsert: false`): when Storage answers that the name is taken (409), or the name still has a row in `cover_trash` (the recycle bin keeps a file 30 days, as long as resized covers are cached), it tries `<name>-2`, `<name>-3`, up to 20 names, then `<uuid>`. If `cover_trash` can't be read, only `<uuid>` is tried. Every upload sets `cacheControl` to `COVER_CACHE_SECONDS` (30 days). A name with no Latin letter or digit left (a Chinese only name, since Storage refuses non ASCII keys) gets `<uuid>.webp` or `<uuid>.jpg` straight away. Any other upload error fails the game at once, with `contentType` `image/webp` or `image/jpeg` from `coverKind`, before the game is saved. Whether a cover will be used is only known at the save, so every valid cover is uploaded first. If the upload fails, the game fails with `upload_failed` and no row is written. If saving fails after the upload, or the file turns out to be unused (AC-7, existing cover or a lost fill race), the file is removed straight from `covers` (not through `cover_trash`, since nothing ever pointed to it). A failed removal, or a crash or timeout between upload and removal, leaves an unused public file. That is accepted, and the failed removal is logged. The game result is unchanged.

*Categories*
- **AC-10**: `feels`, `themes`, and `mechanics` are optional arrays of slugs (at most 30 each, or the game fails `invalid_fields`). Slugs are trimmed, lowercased, and deduped. Slugs not in their list are dropped and listed in the warning `unknown_categories` (for example `["themes:space-opera"]`). The game is still saved with the valid ones.

*Response*
- **AC-11**: When access and shape pass, the answer is `200` even if every game failed: `{ "dry_run": bool, "member": "matched"|"unmatched", "summary": { "created", "owned_existing", "exists", "failed" }, "results": [ { "index", "name", "status", "game_id"?, "existing_game_id"?, "cover_filled"?, "error"?, "fields"?, "warnings": [] } ] }`. Games run one by one in array order, and `results[i]` belongs to `games[i]`. Error codes: `invalid_fields`, `cover_invalid`, `name_zh_taken`, `upload_failed`, `save_failed`. A result has an `error` exactly when its status is `failed`, and `summary.failed` counts those. Warnings (`tint_ignored`, `unknown_categories`) never change the status.
- **AC-12**: `"dry_run": true` runs every check (key, shape, member match, fields, cover bytes, slugs, existing name lookup, and whether a cover would fill) and returns the statuses the real run would give, with `"dry_run": true`. Inside one batch the runner remembers the normalized names and BGG ids it would have created, so a repeat later in the same dry run reports `owned_existing` or `exists` (or `name_zh_taken`), just as the real run would. It uploads no file, writes no row, takes no row lock, and clears no cache.

*After saving*
- **AC-13**: After a real batch in which any game created a game, added an owner, or filled a cover (even if later games failed), the API calls `revalidateTag(GAMES_TAG, "max")` once, so home, shelf, and the game sheet show the change on the next views without waiting out the 5 minute cache.
- **AC-14**: The Review page (`/{locale}/admin/review`) shows a small "Via form" label on rows whose game has `added_via` `batch`, on both tabs. A To review row whose game has a `game_batch_submissions` row also shows that email with "(no account)", so you can assign the owner in the editor. When the game is marked reviewed (by "Looks right" or "Save and looks right"), its submission row is deleted, so the email is kept only while it is useful. All new text exists in English and Chinese, and the label fits at 360 px with no sideways scroll.

*Categories endpoint*
- **AC-15**: `GET /api/v1/categories` (same key) answers `200` with `Cache-Control: no-store` and `{ "feels": [...], "themes": [...], "mechanics": [...] }`. Each entry is `{ "slug", "name_en", "name_zh", "description_en" }` (`description_en` is null outside mechanics), in each list's `position` order.

*Operations*
- **AC-16**: Each request logs one line: route, dry run or not, member matched or not, game count, the summary counts, and the duration. Each failed game logs its index and error code, and for `save_failed` or `upload_failed` only the Postgres `SQLSTATE` or the Storage status code, never the error message or detail (a unique violation detail holds the game name). Logs never hold the email, the key, the base64 text, or the game details.
- **AC-17**: A guide at `docs/guides/n8n-batch-add.md` shows the whole n8n flow: the Header Auth credential, reading the Google Form answers, fetching `/api/v1/categories` for the AI prompt, the AI agent prompt and its JSON output shape, the BGG cover steps (a Bearer Auth credential holding the BGG XML API token, the VPN, `xmlapi2/search` with the AI's English name, `xmlapi2/thing` for the `image` URL and the BGG id, downloading the image, retrying on BGG's 202 and 429 answers one request at a time, and sending no cover when there is no match), shrinking with the Edit Image node (600 px wide, JPEG, quality about 75), turning the file into base64, grouping into batches of at most 10, the HTTP Request node, a sample request and response, a table of every status and error code, and testing with `dry_run`. `.env.example` lists `BATCH_API_KEY`.

*BGG link and credit*
- **AC-18**: `bgg_id` is optional: a JSON whole number or a string of digits, 1 to 2147483647; `""`, `null`, or a missing key means none; anything else fails that game with `invalid_fields` and `fields.bgg_id` = `notWholeNumber`. A game created with a `bgg_id` gets `source_kind` `lookup`, `source_provider` `bgg`, `source_id` = the id as text, and `source_url` = `https://boardgamegeek.com/boardgame/<id>`. Without one it gets `source_kind` `manual` and no source fields. A `bgg_id` already linked to a game makes that game the existing one (AC-6), so the same BGG game is never added twice under two names. A dry run reports the same.
- **AC-19**: The game sheet (the modal and the `/games/[id]` page) of a game with `source_provider` `bgg` shows a small muted line at its end: "Powered by BGG" and a "View on BGG" link to `source_url`. The link opens in a new tab with `rel="noopener noreferrer"`. A game with no BGG link shows neither. "Powered by BGG" stays the same in both languages (it is BGG's credit wording); "View on BGG" is translated. It fits at 360 px with no sideways scroll.

## Decision

**Chosen option**: Option 1: A versioned Next.js route handler with a bearer key, one SQL function per game.

Add `POST /api/v1/games/batch` and `GET /api/v1/categories` as route handlers in this app. They check one shared key, validate in shared TypeScript, and save each game through a new database function, `batch_add_game`, that only the service role (the secret key) may run.

**Implementation skills**: `supabase` (`supabase/agent-skills`, `.claude/skills/supabase/`) · `supabase-postgres-best-practices` (`supabase/agent-skills`, `.claude/skills/supabase-postgres-best-practices/`)

**Calls made here** (pick, why, runner up):
- **Code layout**: the pure request parser `parseBatchRequest` lives in `src/lib/games/batch.ts`, next to `new-game.ts` and `cover-image.ts` whose rules it reuses. The runner `addGamesBatch(admin, request)` lives in `src/lib/games/batch-run.ts` and takes the admin client as a parameter (type import only), because AGENTS.md lets only `route.ts`, `actions.ts`, and `src/lib/supabase/**` import the admin client. A future website batch calls the same runner from an `actions.ts` with the member's id. Runner up: put everything in `route.ts`, which can't be reused.
- **Member lookup once, in SQL**: the runner calls `batch_member(p_email)` once per request (`auth.users.email` ignoring case, joined to an `active` profile) and passes the id (or null) as `p_member_id` to every `batch_add_game` call, so the whole batch and the `"member"` field agree. Runner up: `auth.admin.listUsers`, which pages through every user.
- **`security definer` functions**: `batch_member` and `batch_add_game` run as their owner, with `set search_path = ''`, revoked from `public`, `anon`, and `authenticated`, and granted only to `service_role`. The owner rights are needed because `game_edits` is revoked from `service_role` (migration `20261124090000`) and `auth.users` is outside the API schemas. They insert into `game_edits` directly and never call `private.write_game_edit` (it requires `is_admin()`, and `auth.uid()` is null here). Runner up: extra table grants to `service_role`, which spreads the rule over several grants.
- **Dry run in the same function**: `batch_add_game(..., p_dry_run boolean)` runs the same lookups and returns the would be status without writing, so a dry run can never drift from the real run. Runner up: a separate preview function, which would have two copies of the rules.
- **Sequential, synchronous processing**: 10 games is about 10 uploads plus 10 calls, a few seconds. The route sets `export const maxDuration = 60`. There is no queue. Runner up: answer 202 and process in the background, which needs a status endpoint for n8n to poll.
- **Cache clearing**: `revalidateGamesFromRoute()` in `src/lib/games/cache.ts` calls `revalidateTag(GAMES_TAG, "max")`. The existing `revalidateGames()` uses `updateTag`, which throws outside a Server Action. `"max"` serves the old page once while it refreshes. That's fine, since these games wait for review anyway. Runner up: `{ expire: 0 }`, which blocks the next visitor on a fresh read.
- **Key handling**: read through `requireEnv` inside a try. A throw or a key shorter than 32 characters means 503. The comparison hashes both sides with SHA-256 and compares them with `crypto.timingSafeEqual`, so length differences don't leak.
- **Payload cap**: read with `request.text()` after checking `Content-Length`, with a 4,000,000 byte cap (10 covers at 153,600 bytes is about 2 MB as base64, plus text). That's under Vercel's 4.5 MB request limit.
- **No rate limit**: the endpoint is closed without the secret key, so a rate limiter guards nothing an attacker can reach. Rotate the key if it leaks.
- **Cover source (2026-12-05)**: real box art from BGG's official XML API, fetched by n8n with a VPN and your registered BGG app token, the same route spec 0018 chose. Not an AI image model (made up art that may look nothing like the box), not scraping (BGG's terms forbid scraping its pages, and shop sites forbid it too), and not Wikipedia's API (free and not blocked, but it has pictures for famous games only). The API itself stays source blind: it receives `cover_base64` as before, so it never needs the BGG token or network access to BGG. Runner up: Wikipedia's page summary images, as an extra fallback later if many games go uncovered.
- **BGG link (2026-12-05)**: n8n sends the `bgg_id` it matched, and the batch stores it in the existing `source_*` columns (spec 0002), exactly as spec 0018's "I own this" and link prompt do. No new column. This lets the Top 200 page show batch games as Owned, and lets the batch find a game by BGG id before its name. Existing links are never changed; a cover fill may add a link only to a game that has none (AC-7). Runner up: covers only, no id, which is simpler but leaves the Top 200 page blind to these games.
- **BGG credit (2026-12-05)**: "Powered by BGG" with a "View on BGG" link on the game sheet of every game linked to BGG (AC-19), decided by `source_provider`, with no per cover tracking. Because a BGG cover only ever arrives with a link (AC-7, AC-18), every BGG cover the batch stores carries its credit. Runner up: one quiet credit line at the bottom of the shelf and home pages, which needs no link but is less precise.

## Feature design

**Data model sketch**:

| Entity | Change | Keys | Notes |
|---|---|---|---|
| `game_added_via` | new enum `('app', 'batch')` | | |
| `games` | new column `added_via game_added_via not null default 'app'` | | Existing rows become `app`. Members have no insert grant on this column, so their inserts get the default `app` with no extra guard. `guard_game_update` gains `added_via` among the columns a non admin cannot change. Review reads `games` directly, so the `game_stats` view needs no rebuild. |
| `game_batch_submissions` | new table: `game_id bigint` PK, `email text not null` (`char_length <= 254`), `created_at timestamptz not null default now()` | `game_id` → `games.id` on delete cascade (1:1) | Written only for a created game with no matched member, by the `security definer` function. RLS on; one `select` policy for admins (`private.is_admin()`); no insert, update, or delete policy. `grant select` to `authenticated`. An `after update of reviewed_at` trigger on `games` deletes the game's submission row when `reviewed_at` goes from null to a value. |
| `game_owners`, `game_feels`, `game_themes`, `game_mechanics`, `game_edits` | no change | | Written by the function. A `game_edits` row has `edited_by` null for a cover fill. |
| `games.source_kind`, `source_provider`, `source_id`, `source_url` | no change (2026-12-05) | unique `games_source_unique_idx (source_provider, source_id)` | Already exist (spec 0002) and already carry spec 0018's BGG link. The batch writes them for a `bgg_id` (AC-18, AC-7). The `games_source_kind_rules` check allows `lookup` with a provider and id. |

**Database functions** (one migration, `security definer`, `set search_path = ''`, `revoke all ... from public, anon, authenticated`, `grant execute ... to service_role`):

- `batch_member(p_email text) returns uuid`: the active member's id for the email (`lower(auth.users.email) = lower(btrim(p_email))`, joined to `profiles.status = 'active'`), or null.
- `batch_add_game(p_member_id uuid, p_email text, p_name text, p_name_zh text, p_description text, p_description_zh text, p_players_min smallint, p_players_max smallint, p_play_time_min smallint, p_play_time_max smallint, p_feels text[], p_themes text[], p_mechanics text[], p_cover_path text, p_cover_tint text, p_dry_run boolean, p_bgg_id integer) returns jsonb` (2026-12-05: `p_bgg_id` added last; the function is dropped by its old signature and created again in a new migration, and the grants are set again). Input is already validated by the parser. Names are normalized with the exact expression of the generated columns (`regexp_replace(lower(x), '[[:punct:][:space:]]', '', 'g')`):
  0. When `p_bgg_id` is set, looks up a game with `source_provider = 'bgg'` and `source_id = p_bgg_id::text` first; a match takes the existing game path of step 1.
  1. Looks up an existing game by `name_normalized`. If one is found: adds the owner when `p_member_id` is set (`on conflict do nothing`), and fills the cover per AC-7 with `update ... where id = ... and cover_path is null` when `p_cover_path` is given, writing the `game_edits` row only when that update hit a row. `p_name_zh` is ignored. Returns `{status: 'owned_existing' | 'exists', game_id, cover_filled}`.
  2. A Chinese name another game holds is allowed.
  3. Otherwise inserts the game (`added_via 'batch'`, the source per AC-18, `added_by` = `p_member_id`), the owner when `p_member_id` is set, the category links for slugs that exist, and the submission row (`lower(btrim(p_email))`) when `p_member_id` is null. Returns `{status: 'created', game_id, unknown_categories}`.
  4. A unique violation on the insert (a race with another writer) is caught. On `games_name_normalized_key` it runs step 1; on `games_source_unique_idx` it runs step 0; any other unique violation is raised.
  The existing game path (`private.batch_existing`) gains `p_bgg_id`: when its cover fill wins, it also sets the BGG link if the game has `source_provider` null and no other game holds that id (AC-7).
  5. With `p_dry_run`, only reads run (no `for update`, no writes), and the would be result is returned. The in batch memory of AC-12 lives in the runner, not here.

**State transitions** (review, unchanged from spec 0013 except the new entry point): batch created → unreviewed (To review). Existing reviewed game plus a filled cover → unreviewed. "Looks right" → reviewed.

**API surface**:

| Endpoint | Method | Key inputs | Key outputs | Auth | Key errors |
|---|---|---|---|---|---|
| `/api/v1/games/batch` | POST | `email`: string (req); `games`: array of 1 to 10 (req), each `name` (req) plus optional fields in AC-3; `dry_run`: boolean (opt) | `dry_run`, `member`, `summary`, `results[]` (AC-11) | Bearer `BATCH_API_KEY` | 401 unauthorized, 400 invalid_request, 413 payload_too_large, 503 batch_api_off; per game: invalid_fields, cover_invalid, upload_failed, save_failed |
| `/api/v1/categories` | GET | none | `feels[]`, `themes[]`, `mechanics[]` (AC-15) | Bearer `BATCH_API_KEY` | 401, 503 |

Sample request (one game):

```json
{
  "email": "member@example.com",
  "dry_run": false,
  "games": [
    {
      "name": "Brass: Birmingham",
      "name_zh": "工业革命：伯明翰",
      "description": "Build networks and industries in 18th century Birmingham.",
      "description_zh": "在十八世纪的伯明翰建设运河、铁路与产业。",
      "players_min": 2, "players_max": "4",
      "play_time_min": 60, "play_time_max": 120,
      "feels": ["thinky"], "themes": ["industry"], "mechanics": ["network-building"],
      "cover_base64": "data:image/jpeg;base64,/9j/4AAQ...",
      "cover_tint": "#8A5A3C",
      "bgg_id": 224517
    }
  ]
}
```

Sample response:

```json
{
  "dry_run": false,
  "member": "matched",
  "summary": { "created": 1, "owned_existing": 0, "exists": 0, "failed": 0 },
  "results": [
    { "index": 0, "name": "Brass: Birmingham", "status": "created", "game_id": 512, "warnings": [] }
  ]
}
```

**Value sourcing**:

| Action | Value produced / displayed | Source |
|---|---|---|
| batch | key check | `Authorization` header vs `BATCH_API_KEY` env var |
| batch | owner and `added_by` | `email` input → `batch_member` once per request → `p_member_id` for every game |
| batch | `member` in the response | `batch_member(email)`, non null means `matched` |
| batch | `name`, `description`, players, play time | input, normalized by `validateNewGame` (spec 0013) |
| batch | `name_zh`, `description_zh` | input, trimmed, blank means null |
| batch | duplicate detection | `games.name_normalized` (generated column), `games.name_zh_normalized` |
| batch | `cover_path` | derived: `coverSlug(name)` (or `crypto.randomUUID()` when it is empty or every numbered name is taken), `-N` from the try, plus `.webp` or `.jpg` from `coverKind(bytes)` |
| batch | `cover_tint` | input `cover_tint`, lowercased if `#rrggbb`, else null |
| batch | category links | input slugs → `feels.slug` / `themes.slug` / `mechanics.slug` ids |
| batch | `unknown_categories` | input slugs with no row in their table |
| batch | `added_via` | constant `batch` in `batch_add_game` |
| batch | `source_kind` | `lookup` when `bgg_id` is given, else constant `manual` (spec 0002 rule: no provider or URL) |
| batch | `source_provider`, `source_id`, `source_url` | input `bgg_id`: `'bgg'`, the id as text, `https://boardgamegeek.com/boardgame/<id>` (same as spec 0018) |
| batch | existing game by BGG id | `games.source_provider = 'bgg'` and `games.source_id = bgg_id::text` |
| batch (n8n, outside the app) | the cover picture and `bgg_id` | BGG XML API: `xmlapi2/search` on the AI's English name, then `xmlapi2/thing` for `id` and `image`, downloaded and shrunk by n8n |
| batch | `game_batch_submissions.email` | input `email`, trimmed and lowercased, only when unmatched |
| batch | `game_edits` row on cover fill | `changed`: only the keys whose value changed; before and after: `cover_path`, `cover_tint`, and `reviewed` (the `reviewed_at` value); `game_name`: `games.name`; `edited_by`: null |
| batch | `cover_tint` on cover fill | input tint when valid, else the game's old `cover_tint` |
| batch | in batch repeats during dry run | runner memory of normalized names it would create |
| batch | log codes | Postgres `SQLSTATE` or Storage status code only |
| batch | `summary` counts | derived from `results[].status` |
| categories | lists | `feels`, `themes`, `mechanics` rows ordered by `position` |
| Review | "Via form" label | `games.added_via` |
| Review | "(no account)" email | `game_batch_submissions.email`, read with the admin's own client (RLS admin only) |
| game sheet | "Powered by BGG" line shown | `games.source_provider = 'bgg'`, read in `getGameDetail` |
| game sheet | "View on BGG" link target | `games.source_url` |

**Key invariants**:
- A game name (normalized) is stored once. The unique index from spec 0013 still holds, and the batch never bypasses it.
- A batch game always starts unreviewed. The batch never marks anything reviewed, and only moves an existing game back to unreviewed when it fills that game's empty cover.
- The batch never changes an existing game's text, numbers, categories, an existing cover, or an existing BGG link.
- One BGG id belongs to at most one game (`games_source_unique_idx`), so the batch never adds the same BGG game twice under two names.
- A BGG cover stored by the batch always comes with a BGG link, so it always shows its credit (AC-7, AC-18, AC-19).
- A dry run writes nothing anywhere (database, storage, cache).
- Only the service role runs `batch_member` and `batch_add_game`. Only admins read `game_batch_submissions`.
- `added_via` is `batch` only when the batch function wrote the row.

**Security model**:
- Access to the API is the one shared `BATCH_API_KEY`, held by Vercel and your n8n credential. Whoever holds it can add games for any email. That's accepted, because the key never reaches a browser and games still wait for review.
- The API writes with the admin client (secret key). Members' RLS doesn't apply, so the function itself enforces every rule above.
- The submitted email is personal data. It's stored only when no account matches, readable only by admins, deleted with the game, and never logged.
- The API never fetches a URL, so there's no SSRF surface (a server tricked into calling internal addresses). That stays true with BGG covers: n8n downloads them, the API only receives bytes.
- The BGG XML API token lives only in n8n (a Bearer Auth credential), never in the app, Vercel, or git. A BGG id sent to the API is only a number; a wrong id at worst links a game to the wrong BGG page, which you see and fix in Review.

**Configuration required**:
- `BATCH_API_KEY`: the shared secret n8n sends as a bearer token. Generate at least 32 random characters (for example `openssl rand -base64 48`). Set it in Vercel for Production only (previews stay off, and Vercel Deployment Protection would block n8n there anyway), in `.env.local` for local tests, and in the n8n Header Auth credential. Leave it unset to turn the API off.

- BGG XML API token (n8n only): from your registered non commercial BGG app (the same prerequisite as spec 0018). Registering needs the VPN, and BGG approves apps by hand. The n8n BGG steps also need the VPN on while they run.

**Critical test scenarios**:
- Happy path: a matched member sends 2 new games, one with a JPEG cover and tint, and both are created with owner, categories, cover, `added_via batch`, and unreviewed, then they show in To review with "Via form". Verifies **AC-4**, **AC-5**, **AC-8**, **AC-10**, **AC-11**, **AC-14**.
- Retry: the same batch sent twice returns `created` then `owned_existing` with the same ids, and no copies. Verifies **AC-6**.
- Cover fill: an existing reviewed game with no cover gets one and moves to To review with a `game_edits` row. An existing game with a cover keeps it and the file is removed. Verifies **AC-7**, **AC-9**.
- Partial failure: a batch with one PNG cover, one bad players range, and one good game returns `cover_invalid`, `invalid_fields`, `created`, and only the good game exists. Verifies **AC-3**, **AC-8**, **AC-11**.
- Unmatched email: games are saved with no owner, a submission row exists, and the Review row shows the email. Verifies **AC-4**, **AC-14**.
- Dry run: same statuses as the real run, and no rows, files, or cache change. Verifies **AC-12**.
- Auth: no key, a wrong key, or an unset key gives 401, 401, and 503, with the body never parsed. An `authenticated` member calling `batch_add_game` through PostgREST is refused, and a member selecting `game_batch_submissions` sees 0 rows. Verifies **AC-1**, **AC-4**.
- Limits: 11 games or 0 games gives 400, and a 4.1 MB body gives 413. Verifies **AC-2**.
- BGG link: a new game with `bgg_id` 224517 is created with `source_kind lookup`, `source_provider bgg`, `source_id '224517'`, and the BGG URL; the same id under a different name reads as existing with the same `game_id`; `bgg_id: 1.5` fails with `fields.bgg_id = notWholeNumber`. Verifies **AC-6**, **AC-18**.
- Link on fill: an unlinked game with no cover gets a cover and the link in one transaction, and `game_edits.changed` includes `source_id`; a game already linked to another BGG id gets the cover but keeps its own link (and still shows the credit); a batch whose `bgg_id` another game holds is matched to that game by step 0, not to the name. Verifies **AC-6**, **AC-7**.
- Credit: the sheet of a BGG linked game shows "Powered by BGG" and "View on BGG" pointing at `source_url`; a manual game shows neither; both languages; 360 px. Verifies **AC-19**.

## Build plan

Tracer Bullet: one game without a cover goes through key, route, function, and table first, then the strands thicken.

1. Migration `supabase/migrations/<timestamp>_batch_add_games.sql`: the `game_added_via` enum, `games.added_via`, `added_via` in `guard_game_update`, `game_batch_submissions` with RLS, the delete on review trigger, and the `security definer` functions `batch_member` and `batch_add_game` (all paths, including dry run, the cover fill, and both race branches). Regenerate `database.types.ts`. Add pgTAP tests in `supabase/tests/` that run as `service_role`: create, existing, `name_zh_taken`, unmatched, cover fill (with and without tint, and a second fill that loses), the `game_edits` row, dry run writing nothing, the submission row removed on review, `authenticated` refused on both functions, and the admin only read. Satisfies **AC-4**, **AC-5**, **AC-6**, **AC-7**, **AC-10**, **AC-12**.
2. Thin thread: `src/app/api/v1/games/batch/route.ts` with the key check and a 503 when off, parsing one game with `name` only, calling `batch_add_game`, answering the result shape, and `revalidateGamesFromRoute()` in `cache.ts`. Add `BATCH_API_KEY` to `.env.example`. Satisfies **AC-1**, **AC-11**, **AC-13**.
3. The full parser `parseBatchRequest` in `src/lib/games/batch.ts` (pure, with Vitest tests): body cap, shape, the 10 game limit, email form, every field (reusing `validateNewGame`), number strings, slug arrays, tint, base64 prefix and decode, and the cover byte checks. Satisfies **AC-2**, **AC-3**, **AC-8**, **AC-10**.
4. The runner `addGamesBatch` in `src/lib/games/batch-run.ts`: sequential games, cover upload before the call, removal on failure or when unused, per game results and summary, with Vitest tests using a fake client. Satisfies **AC-7**, **AC-9**, **AC-11**.
5. Dry run through the route and runner (no upload, no cache clear). Satisfies **AC-12**.
6. `src/app/api/v1/categories/route.ts`: same key check, a read through the admin client, `no-store`. Satisfies **AC-15**.
7. Logging: one summary line per request and one line per failed game, with no email, key, base64, or details. Satisfies **AC-16**.
8. Review page: read `added_via` and the submission email in `src/lib/games/review.ts`, show the "Via form" label and "(no account)" email in the review rows, make the edit history show a null editor as "Via form" and cope with the `reviewed` key, and add the English and Chinese messages. Check at 360 px. Satisfies **AC-7**, **AC-14**.
9. `docs/guides/n8n-batch-add.md`, the n8n guide with the node chain, the AI prompt and output shape, Edit Image settings, batching, the sample request and response, the code table, and dry run. Satisfies **AC-17**.
10. An end to end check against the local stack (Vitest calling the route handler, or a short script run by hand): matched, unmatched, retry, cover fill, and partial failure. Satisfies **AC-4** to **AC-9**, **AC-11**.

BGG covers, link, and credit (2026-12-05). Tasks 1 to 10 are built; these thicken the same thread, database first:

11. Migration `supabase/migrations/<timestamp>_batch_bgg_link.sql`: drop `batch_add_game` by its old signature and create it again with `p_bgg_id integer` last (step 0 lookup, the source columns on insert, the `games_source_unique_idx` race branch), update `private.batch_existing` for the link on fill, and grant again to `service_role` only. Regenerate `database.types.ts`. Extend `13_batch_add_games.test.sql`: create with a BGG id, find by BGG id under another name, the race branch, link on fill (unlinked, already linked, `source_id` in `game_edits.changed`), dry run by BGG id. Satisfies **AC-6**, **AC-7**, **AC-18**.
12. Parser and runner: `bgg_id` in `parseBatchGame` (whole number or digits, 1 to 2147483647, else `notWholeNumber`), passed as `p_bgg_id` by `addGamesBatch`, and BGG ids in the dry run's in batch memory. Vitest cases next to the existing ones. Satisfies **AC-3**, **AC-12**, **AC-18**.
13. Game sheet credit: `getGameDetail` reads `source_provider` and `source_url`; the sheet shows "Powered by BGG" and the "View on BGG" link for BGG linked games; English and Chinese messages; a test of the detail builder on fixtures with and without a link. Check at 360 px. Satisfies **AC-19**.
14. Guide: rewrite the cover part of `docs/guides/n8n-batch-add.md` for the BGG steps (token, VPN, search, thing, download, retries, no match). Satisfies **AC-17**.

## Consequences

**Positive**:
- Members can add a whole collection from a form, and n8n setup is one credential and one HTTP Request node.
- The rules are the Add form's rules. The parser and runner are ready for a website batch later.
- Retries are safe, so n8n can retry on timeouts without making copies.

**Negative / tradeoffs**:
- One shared key: a leak lets anyone add games for any email until you rotate it. Review is the safety net.
- AI text can be wrong, and BGG search can match the wrong game (a similar name, or an edition). You carry that review work, and the label only points at it.
- Box art belongs to the publishers. Copying it is fine for a small non commercial community site with BGG credited, the same stance as spec 0018, but it needs a rethink if the site ever earns money.
- The BGG steps need the VPN on and a BGG app approved by hand. Until then, the n8n flow sends games with no cover.
- A game BGG doesn't know arrives with no cover, and you add one in the Review editor.
- Shrinking lives in n8n. A misconfigured Edit Image node shows up as `cover_invalid` per game, not as a fix on the server.
- A filled cover un-reviews a game you already approved, so it reappears in To review.
- The secret key path skips RLS, so `batch_add_game` must carry every rule itself, and its pgTAP tests are the only guard.

**Neutral**:
- A new `/api/v1/` prefix. The proxy matcher already skips `/api`, so there's no locale redirect.
- A new enum, a new column, and a new admin only table holding emails.

## Follow-up

- [ ] Website batch add (later): an `actions.ts` that calls `addGamesBatch` with the signed in member, with no key and no email.
- [ ] Root `AGENTS.md` (via /sync): add `BATCH_API_KEY`, the `/api/v1` routes, and that route handlers clear the cache with `revalidateTag(GAMES_TAG, "max")`, never `revalidateGames()`.
- [ ] Optional later: let members send a photo of their real box when BGG has no match.
- [ ] Register a non commercial BGG XML API app (VPN on) and put the token in an n8n Bearer Auth credential. Shared with spec 0018, which needs the same token as `BGG_API_TOKEN`.
- [ ] Update the n8n plan, prompts, and manual steps (`docs/guides/n8n-agent-plan.md`, `n8n-agent-prompts.md`, `n8n-manual-steps.md`, and their pages): replace the AI image nodes (C2) with BGG search, thing, and download, and send `bgg_id`.
- [ ] `verify.md`: add steps for AC-18 and AC-19 when the build lands (`/develop` writes them).
- [ ] Optional later: use BGG's players, play time, and description instead of AI guesses for games BGG knows, keeping the AI for the Chinese text.
- [ ] Spec 0018 coordination: when the Top 200 sheet and the shelf game sheet both show BGG data, keep one "Powered by BGG" credit component for both.
- [ ] Optional later: a sweep that deletes `covers` files no game points to (left by a crash between upload and removal, AC-9).
