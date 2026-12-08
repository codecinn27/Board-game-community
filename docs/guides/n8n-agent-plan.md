# Build plan for the n8n agent: Google Sheet → board games on the shelf

Paste everything below the line into the n8n AI agent.

---

## Goal

Build one n8n workflow that I start by hand. It reads new rows from my Google Sheet, turns each member's list of board game names into full game records with OpenAI (details, categories, a cover picture), checks them against my backend's rules, and sends them to my batch API, which saves them in Supabase. Finally it writes the result back into the same sheet.

Read the sheet with the **Google Sheets** node. Do not use a Google Forms node or a form trigger.

Build it so it is cheap: never call OpenAI for a game my backend already has, and never make a cover for a game that will not use it.

## What exists already (do not build these)

**The Google Sheet** (the source of the games):

- Spreadsheet ID: `1mN1daJakUskusBglveBsAbEt9uCHULpQiYpG9yh6Xq8`
- URL: `https://docs.google.com/spreadsheets/d/1mN1daJakUskusBglveBsAbEt9uCHULpQiYpG9yh6Xq8/edit`
- Tab: `Form responses 1` (gid `1506560389`), the only tab. The header is row 1, data starts at row 2.

| Column | Header (copy exactly) | Example |
|---|---|---|
| A | `Timestamp` | `04/12/2026 00:21:36` (day/month/year) |
| B | `Email address` | `member@example.com` |
| C | `桌游 (请填写你的答案）` (half width `(` but full width `）`) | `Citadel`↵`Avalon`↵`石器时代` |
| D | `Status` (does not exist yet: the workflow's first step adds it, see step 3) | empty means "not sent yet" |

One row per member answer. The games cell holds many games, one per line, sometimes separated by `,` `，` `、` `;` instead. New rows keep arriving at the bottom (from my Google Form, or typed in by hand), so never assume a fixed number of rows.

**My backend** (base URL in the Config node, for example `https://<my site>`):

- `GET /api/v1/categories`: returns `{ "feels": [...], "themes": [...], "mechanics": [...] }`. Each entry is `{ "slug", "name_en", "name_zh", "description_en" }`.
- `POST /api/v1/games/batch`: body `{ "email": string, "dry_run": boolean, "games": [ ... up to 10 ... ] }`.
- Both need the header `Authorization: Bearer <BATCH_API_KEY>`.

Batch API answers:

- `401 unauthorized` (wrong key), `503 batch_api_off` (key not set on the server), `413 payload_too_large`, `400 invalid_request` with a `message`. Stop the workflow on any of these and show the message.
- Otherwise `200`:
  ```json
  {
    "dry_run": false,
    "member": "matched",
    "summary": { "created": 1, "owned_existing": 0, "exists": 0, "failed": 0 },
    "results": [
      { "index": 0, "name": "Catan", "status": "created", "game_id": 512, "warnings": [] }
    ]
  }
  ```
  `results[i]` belongs to `games[i]`. `status` is `created`, `owned_existing` (name already saved, the member now owns it), `exists` (already saved, email matched no member), or `failed` with `error` = `invalid_fields` (plus a `fields` map), `cover_invalid`, `name_zh_taken` (plus `existing_game_id`), `upload_failed`, or `save_failed`. Warnings look like `{ "code": "tint_ignored" }` or `{ "code": "unknown_categories", "slugs": ["themes:space-opera"] }` and never change the status.
- `"dry_run": true` runs every check and returns the real statuses, but saves nothing. Use it freely; it costs nothing.
- Sending the same game twice never makes a copy, so retries are safe.

Rules for each game (the backend refuses anything else):

| Field | Rule |
|---|---|
| `name` (required) | 1 to 200 characters after trimming, at least one letter, digit, or Chinese character (not only symbols) |
| `name_zh` | optional, same rule; `""` or missing means none |
| `description` | optional, at most 4000 characters |
| `description_zh` | optional, at most 4000 characters |
| `players_min`, `players_max` | optional whole numbers 1 to 99, min not above max |
| `play_time_min`, `play_time_max` | optional whole numbers 1 to 1440 (minutes), min not above max |
| `feels`, `themes`, `mechanics` | optional arrays of slugs from `/api/v1/categories`, at most 30 each |
| `cover_base64` | optional; standard base64 of a **JPEG or WebP**, at most **153,600 bytes after decoding**; a `data:image/jpeg;base64,` prefix and line breaks are fine |
| `cover_tint` | optional, `#rrggbb` |

Use `null` (or leave the key out) for anything unknown. Never send `0`, decimals, or text in number fields.

## Credentials to create

1. **Google Sheets OAuth2**: signed in with the Google account that owns the sheet, so the workflow can both read rows and write the `Status` column. (The public share link is view only, and n8n should not rely on it.)
2. **OpenAI API**: one credential for both the chat model and the image model.
3. **Header Auth** named `Board game batch key`: Name `Authorization`, Value `Bearer <BATCH_API_KEY>`.

## Privacy rule

Never send the member's email to OpenAI. Only game names go to OpenAI. The email goes only to my backend.

## The workflow, node by node

### 1. Manual Trigger
`When clicking 'Execute workflow'`.

### 2. Set node: `Config`
Plain values the rest of the flow reads:

- `base_url`: my site, no trailing slash
- `sheet_id`: `1mN1daJakUskusBglveBsAbEt9uCHULpQiYpG9yh6Xq8`
- `sheet_name`: `Form responses 1`
- `email_column`: `Email address`
- `games_column`: `桌游 (请填写你的答案）`
- `status_column`: `Status`
- `dry_run_only`: `true` while testing. When true, the flow stops after step 13 and writes "would be: …" into `Status` without saving anything.
- `max_games_per_run`: `60` (a cost cap; extra games wait for the next run)
- `chat_model`: a current small, low cost OpenAI chat model that supports JSON output
- `image_model`: OpenAI's current image model (for example `gpt-image-1`)

### 3. Google Sheets: `Read rows`
Document by ID (`sheet_id`), sheet `Form responses 1`. Operation **Get Row(s)**, all rows (no filter: filtering on an empty cell is unreliable, step 4 does it). Keep n8n's `row_number` on each item; later steps update rows with it.

The `Status` column does not exist yet. Before the first real run, add the header `Status` in cell `D1` (I can do it by hand, or the agent can add a one time Google Sheets **Update Row** on row 1). Treat a missing `Status` value the same as an empty one.

### 4. Code: `Split into games` (run once for all items)
For each row whose `Status` is empty:

- Read the email from `email_column` and the games from `games_column`. If either header is not found exactly, fall back to the header containing `Email`/`邮件` and the header starting with `桌游`, so a small header change doesn't break the flow.
- Skip rows where both the email and the games cell are empty (blank rows at the bottom).
- Email: trim it. If it doesn't match `^[^@\s]+@[^@\s]+$` or is longer than 254 characters, output `{ row_number, status: "invalid email" }` for the sheet and skip the row.
- Games: split on `/\r?\n|[,，、;；]/`, trim each part, and remove leading list marks such as `1.`, `1、`, `-`, `•`, `*`. Drop empty parts and parts with no letter, digit, or Chinese character. Cut each name to 200 characters. Drop repeats within the row (compare lowercased with spaces and punctuation removed).
- Output one item per game: `{ row_number, email, typed_name }`.
- Stop adding items after `max_games_per_run` and mark the rows left over so they are not skipped forever (leave their `Status` empty).

Route rows with no valid game (or a bad email) to step 16 with a short status such as `"invalid email"` or `"no games found"`.

### 5. HTTP Request: `Get categories` (Execute Once)
`GET {{base_url}}/api/v1/categories`, Header Auth credential. Keep three slug lists (feels, themes, mechanics) plus the English names, and give the mechanics their `description_en`, for the prompt.

### 6. Code + HTTP Request: `Pre check names` (dry run, names only)
Group the step 4 items by email and cut them into chunks of 10. For each chunk, POST to the batch API with `"dry_run": true` and `games: [{ "name": typed_name }, ...]`.

- Games answered `owned_existing` or `exists` are already on the shelf. Mark them `skip_ai = true`. They still go to the real send in step 14, as name only, so the member becomes an owner. No OpenAI cost.
- Games answered `created` go on to step 7.

(This saves money: popular games like Catan are usually already saved.)

### 7. OpenAI chat: `Write game details` (one call per game)
Use **Message a Model** with JSON output (or an AI Agent with a Structured Output Parser). Send only `typed_name`, never the email.

System prompt:

```
You fill in facts about a real, published board game for a community game shelf.
The member typed the name below; it may be in English or Chinese, and may have a typo.

Answer with JSON only, exactly this shape:
{
  "known": true or false,              // false if you are not sure this board game exists
  "name": "official English name",
  "name_zh": "common Simplified Chinese name, or \"\" if you are not sure",
  "description": "1 to 3 plain English sentences, under 500 characters, no marketing words",
  "description_zh": "the same in Simplified Chinese",
  "players_min": number or null, "players_max": number or null,
  "play_time_min": minutes or null, "play_time_max": minutes or null,
  "feels": [up to 2 slugs], "themes": [up to 2 slugs], "mechanics": [up to 3 slugs],
  "cover_prompt": "one sentence describing an original illustration in the spirit of this game: setting, mood, main objects, colours",
  "cover_tint": "#rrggbb, the main colour of that illustration"
}

Pick slugs ONLY from these lists. Never invent a slug.
feels: {{ feels slugs with English names }}
themes: {{ themes slugs with English names }}
mechanics: {{ mechanics slugs with English names and descriptions }}

Never invent a game. If "known" is false, keep "name" as the typed name and leave every other field empty or null.
```

User message: `Typed name: {{ typed_name }}`

### 8. Code: `Clean details` (the first rule check)
For each AI answer, make it safe for the backend rules table above:

- `name`: trimmed; if empty, too long, or only symbols, use `typed_name`.
- `name_zh`: trimmed; drop it if empty, over 200 characters, or only symbols.
- If `known` is false: keep only `name` (= `typed_name`), set `needs_review_note = "AI did not recognise this game"`, and skip the cover (step 10).
- Numbers: keep only whole numbers in range (players 1 to 99, minutes 1 to 1440). If min is above max, swap them. Anything else becomes `null`.
- Descriptions: trim; cut to 4000 characters.
- Slugs: lowercase, trim, dedupe, keep only slugs that are in the step 5 lists, at most 30 each.
- `cover_tint`: keep only if it matches `^#[0-9a-fA-F]{6}$`, then lowercase it.
- Keep `row_number`, `email`, `typed_name`, `cover_prompt`, and `known` on the item.

### 9. HTTP Request: `Check details` (dry run, no covers)
Group by email, chunk into 10, POST with `"dry_run": true` and the cleaned games **without** `cover_base64`.

- `owned_existing` or `exists`: the AI's official name matched a saved game (for example the member typed `璀璨宝石` and the AI answered `Splendor`). Mark `skip_cover = true`.
- `failed` + `name_zh_taken`: remove `name_zh` from that game and keep it.
- `failed` + `invalid_fields`: use the `fields` map to null out the named fields and keep the game; if `name` itself is in `fields`, drop the game and record `"rejected: <code>"` for the sheet.
- `created`: this game needs a cover; go on to step 10.

### 10. OpenAI image: `Make cover` (only for games still `created`, `known` true, and not `skip_cover`)
Operation **Generate an Image** with `image_model`:

- Prompt: `"Square illustration for a board game shelf tile. " + cover_prompt + " Original artwork. No text, no letters, no logos, no copies of real box art."`
- Size `1024x1024`, quality **low**, output format **jpeg** (or webp) if the node offers it, with compression around 70.
- Return the image as binary.

### 11. Edit Image: `Shrink cover`
Resize to **600 px wide** (keep the aspect ratio), format **JPEG**, quality **75**. If this node is unavailable on this n8n, skip it and rely on step 10's low quality JPEG plus the size check in step 12.

### 12. Extract From File + Code: `Cover to base64`
Move the binary to a base64 string in `cover_base64`. Then check it in a Code node:

- Decoded size `Buffer.from(b64, 'base64').length` must be at most `153600`.
- The first bytes must be JPEG (`ff d8 ff`) or WebP (`RIFF....WEBP`).

If either check fails, remove `cover_base64` (send the game without a cover, it gets a plain colour tile) and note `"no cover: too big"`. Never let one bad cover stop the batch.

### 13. HTTP Request: `Final dry run`
Rebuild the batches: group every game (the step 6 name only ones, plus the cleaned ones with covers) by email, chunk into 10, same order as before, and POST with `"dry_run": true`. Keep a map from each batch's `index` back to `row_number` and `typed_name`.

- If any game is still `failed`, apply the same fixes as step 9 (drop `cover_base64` on `cover_invalid`), and drop it if it fails again.
- If `dry_run_only` is true: write `"would be: created 3, owned 2, failed 0"` per row in step 16 and stop here.

### 14. HTTP Request: `Send batch` (the real save)
POST each batch with `"dry_run": false`.

- Options: timeout **60000 ms**, **Retry On Fail** 3 times with 5 s wait (retries are safe, they never make copies).
- Batch size 1, so batches go one at a time.
- On `401`, `503`, `413`, or `400`, stop the workflow and show the error. Don't mark any row as sent.

### 15. Code: `Summarise per row`
Using the index map, collect each row's results into one short line, for example:

```
created 3 · owned 2 · failed 1 (Gloomhaven: upload_failed) · 2026-12-04 10:40
```

Add `(no account)` when the batch answered `"member": "unmatched"`, so I know to assign the owner in Review. Add any `known: false` notes.

### 16. Google Sheets: `Write status`
Same document and tab as step 3. Operation **Update Row**, matched on `row_number`, writing only the `Status` column (column D). Never change columns A to C. Rows with an invalid email or no games get their short reason too, so they are never sent twice.

## How to test before the real run

1. Set `dry_run_only = true`. Add a test row to the sheet (submit the form, or type it in): my own email in column B and three games in column C, one per line: one my site already has (for example `Catan`), one new game, and one nonsense name (`asdfgh`). The row already in the sheet (`Citadel`, `Avalon`, `石器时代`) is a good real test too.
2. Run it. Expect: Catan `would be owned_existing` with no OpenAI calls; the new game goes through text, cover, and `would be created`; the nonsense name is `known: false` with no cover.
3. Check the n8n execution: no OpenAI call for Catan, one image call only for the new game, and every dry run answered `200`.
4. Set `dry_run_only = false`, clear the `Status` cells, and run again. The new games appear in my site's Review page with a "Via form" label.

## Things to avoid

- Don't send the email to OpenAI.
- Don't send more than 10 games in one request, or more than one email in one request.
- Don't send PNG covers or covers over 150 KB; shrink them first.
- Don't put `0`, decimals, or text in number fields; use `null`.
- Don't mark a sheet row as sent until step 14 answered `200` for its batch.
