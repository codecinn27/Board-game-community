# Verify: Batch add games · spec 0020 · updated 2026-12-03
_Steps derived from spec 0020 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

Run against the local stack, never the real project: start the dev server with the local Supabase URL and keys and a test `BATCH_API_KEY` set in the shell (they win over `.env.local`, which points at the real project). A ready script that runs the API steps below sat in the build session's scratchpad (`batch-e2e.mjs`); all 25 of its checks passed on 2026-12-03.

## UI / manual
- [x] Sign in as an admin, open `/en/admin/review` at 360 px wide → a batch game shows a "Via form" badge on To review and on Reviewed, with no sideways scroll → AC-14
- [x] Same page, a game sent with an email that matches no member → "Added by <email> (no account)", the long email wraps inside the row → AC-14
- [ ] `/zh/admin/review` → "来自表单" and "<email>（无账号）" read naturally (native reader check) → AC-14
- [ ] Dark mode at 360 px → the badge and email line are readable → AC-14
- [x] Click "Looks right" on the "(no account)" game → it moves to Reviewed, and `game_batch_submissions` has no row for it → AC-14
- [ ] Fill a cover on a game that was reviewed → it reappears in To review with the new cover → AC-7
- [ ] After a real batch, open home and the shelf → the new games show (after one refresh, since the cache clears with `"max"`) → AC-13

## Commands
- [x] `supabase test db` → `13_batch_add_games.test.sql` passes (47 checks) and `05_merge_readiness` passes → AC-4 to AC-7, AC-10, AC-12, AC-14
- [x] `pnpm vitest run src/lib/games/batch` → parser, key, and runner suites pass → AC-1 to AC-3, AC-8 to AC-12, AC-16
- [x] POST with no `Authorization` header → `401 {"error":"unauthorized"}` → AC-1
- [x] POST with a wrong key and a body that is not JSON → 401, not 400 (the key is checked first) → AC-1
- [x] Start the server with `BATCH_API_KEY` empty, then with 31 characters → both routes answer `503 {"error":"batch_api_off"}` → AC-1
- [x] GET or OPTIONS on the batch route → 405 with no `Access-Control-*` headers → AC-1
- [x] POST 0 games, 11 games, `games` as an object, an email with two `@` → each `400 invalid_request` with a message → AC-2
- [x] POST a body over 4,000,000 bytes → `413 payload_too_large` → AC-2
- [x] POST a game with `players_min: 4.5`, one with `"players_min": "4 "`, one with `players_min: 5, players_max: 2` → `notWholeNumber`, created with 4, `playersOrder` → AC-3
- [x] POST with the email of an active member in capitals → `"member":"matched"`, the member owns the games and is `added_by` → AC-4 (value source: `batch_member`)
- [x] POST with the email of a disabled member → `"member":"unmatched"`, no owner, a submission row with the lowercased email → AC-4
- [x] POST a new name → `created` with `game_id`; the row has `added_via batch`, `source_kind manual`, `reviewed_at` null → AC-5 (value sources: `added_via`, `source_kind`)
- [x] POST the same batch twice → second answer `owned_existing` with the same ids; one row per name → AC-6 (value source: `name_normalized`)
- [x] POST a new English name with another game's Chinese name → `failed`, `name_zh_taken`, that game's `existing_game_id` → AC-6 (value source: `name_zh_normalized`)
- [x] POST a cover for an existing game with no cover, no tint → `cover_filled: true`, old tint kept, `game_edits.changed` is `{cover_path,reviewed}` with `edited_by` null → AC-7 (value sources: cover fill tint, `game_edits` row)
- [x] POST a cover for a game that already has one → `cover_filled: false`, the cover is unchanged, and the uploaded file is gone from `covers` → AC-7, AC-9
- [x] POST a PNG, URL safe base64, and a 160 KB JPEG → each `cover_invalid`, nothing saved → AC-8
- [x] POST `cover_tint: "#8A5A3C"` → stored `#8a5a3c`; `"red"` → null plus `{"code":"tint_ignored"}` → AC-8 (value source: `cover_tint`)
- [x] A created cover is at `<uuid>.jpg` or `<uuid>.webp` in the root of `covers` with the right content type → AC-9 (value source: `cover_path`)
- [ ] A created cover is named after the game (`pinocchio.webp`), a taken name gets `-2`, and a Chinese only name gets `<uuid>` → AC-9, 2026-12-05 (unit tested in `batch-run.test.ts`; not yet checked against real Storage)
- [x] POST `themes: ["Fantasy", "space-opera"]` → fantasy linked, warning `{"code":"unknown_categories","slugs":["themes:space-opera"]}` → AC-10 (value sources: category links, `unknown_categories`)
- [x] A batch of PNG, bad range, good game → 200, statuses `failed`, `failed`, `created`, summary `{created:1, failed:2}` → AC-11 (value source: `summary`)
- [x] The same batch with `"dry_run": true`, including a repeated name and a repeated Chinese name → the real statuses; games, files, and `game_edits` counts unchanged → AC-12 (value source: in batch memory)
- [x] GET `/api/v1/categories` → 200, `Cache-Control: no-store`, three lists in position order, `description_en` null outside mechanics → AC-15
- [x] Read the server log after a batch with failures → one `[batch-add] route=...` line plus one line per failed game with only index, error, and code; no email, name, key, or base64 → AC-16
- [x] `.env.example` lists `BATCH_API_KEY`; `docs/guides/n8n-batch-add.md` covers every step and code → AC-17

## Acceptance-criteria coverage
- AC-1: key unit tests, the 401, 503, 405 steps · AC-2: parser tests, the 400 and 413 steps · AC-3: parser tests, the number step · AC-4: pgTAP, matched and disabled steps · AC-5: pgTAP, the created step · AC-6: pgTAP, retry and Chinese name steps · AC-7: pgTAP, the two cover steps, the To review step · AC-8: parser tests, cover and tint steps · AC-9: runner tests, the file steps · AC-10: pgTAP, the categories step · AC-11: runner tests, the partial failure step · AC-12: pgTAP, runner tests, the dry run step · AC-13: the home and shelf step · AC-14: pgTAP, the four Review steps · AC-15: the categories step · AC-16: runner test, the log step · AC-17: the last step
