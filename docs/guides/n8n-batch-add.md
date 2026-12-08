# Batch add games with n8n

This guide walks you through the n8n flow that turns Google Form answers into games on the shelf (spec [0020](../specs/0020-batch-add-games/index.md)). Each step is a recommendation; adjust it to your own n8n setup.

The flow, in short:

```
Google Form answer
  → read the answer (email + list of game names)
  → split the list into one item per game
  → fetch the categories (once)
  → AI agent writes the details for each game
  → make a cover image, shrink it, turn it into base64
  → group into batches of at most 10
  → HTTP Request: POST /api/v1/games/batch
```

Every game lands unreviewed with a "Via form" label in your Review page. You check the AI text and cover there before you approve it.

## 1. Set the key

1. Make a key of at least 32 random characters, for example `openssl rand -base64 48`.
2. In Vercel, add `BATCH_API_KEY` with that value for **Production only**. Previews stay off on purpose (and Vercel Deployment Protection would block n8n there anyway). Redeploy so the value is picked up.
3. For local tests, put the same kind of value in `.env.local`.
4. In n8n, create a **Header Auth** credential:
   - Name: `Authorization`
   - Value: `Bearer <your key>`

Leave `BATCH_API_KEY` unset to turn the API off: both routes then answer `503 {"error":"batch_api_off"}`. If the key ever leaks, make a new one and update Vercel and n8n.

## 2. Read the Google Form answers

Use the **Google Sheets Trigger** on the form's response sheet (or the Google Forms node, if you have it). You need two columns:

- the respondent's email (turn on "Collect email addresses" in the form), and
- the list of game names, one per line.

Add a **Code** node that splits the list into one item per game and keeps the email on each item:

```js
const out = [];
for (const item of $input.all()) {
  const email = item.json["Email Address"];
  const names = String(item.json["Your games"] ?? "")
    .split(/\r?\n|,/)
    .map((name) => name.trim())
    .filter(Boolean);
  for (const name of names) out.push({ json: { email, name } });
}
return out;
```

The email should match the email of a member account. If it does not, the games are still saved, with no owner, and the email shows on the Review row as "(no account)" so you can assign the owner in the editor.

## 3. Fetch the categories (once per run)

Add an **HTTP Request** node, set to run once (Settings → Execute Once):

- Method: `GET`
- URL: `https://<your site>/api/v1/categories`
- Authentication: the Header Auth credential from step 1

It answers:

```json
{
  "feels": [{ "slug": "strategy", "name_en": "Strategy", "name_zh": "策略", "description_en": null }],
  "themes": [{ "slug": "fantasy", "name_en": "Fantasy", "name_zh": "奇幻", "description_en": null }],
  "mechanics": [{ "slug": "trading", "name_en": "Trading", "name_zh": "交易", "description_en": "Swap goods or make deals with other players." }]
}
```

Each list is in display order. Put the slugs into the AI prompt so the agent only picks real ones. A slug the app does not know is dropped and reported back as a warning, so a wrong pick never fails the game.

## 4. The AI agent

Use an **AI Agent** (or a plain chat model node) with a **Structured Output Parser**. A prompt that works well:

```
You fill in details for a board game, for a community shelf.
Game name as typed by a member: {{ $json.name }}

Answer with JSON only, in this exact shape:
{
  "name": official English name,
  "name_zh": Simplified Chinese name, or "" if you are not sure,
  "description": 1 to 3 plain English sentences, under 600 characters,
  "description_zh": the same in Simplified Chinese,
  "players_min": whole number, "players_max": whole number,
  "play_time_min": minutes as a whole number, "play_time_max": minutes as a whole number,
  "feels": up to 2 slugs from: {{ $('Categories').item.json.feels.map(f => f.slug).join(', ') }},
  "themes": up to 2 slugs from: {{ $('Categories').item.json.themes.map(t => t.slug).join(', ') }},
  "mechanics": up to 3 slugs from: {{ $('Categories').item.json.mechanics.map(m => m.slug).join(', ') }},
  "cover_prompt": one sentence describing a box cover image for this game, no text in the image
}
Leave a number as null if you do not know it. Never invent a game that does not exist.
```

Rules the API checks (the same as the website's Add form):

- `name`: 1 to 200 characters, at least one letter or number.
- `name_zh`: 1 to 200 characters, at least one character that is not a space or punctuation; blank means none.
- `description` and `description_zh`: at most 4000 characters each.
- Players 1 to 99, play time 1 to 1440 minutes, each minimum not above its maximum. Whole numbers only; a string of digits such as `"4"` is fine.
- `feels`, `themes`, `mechanics`: at most 30 slugs each.

## 5. The cover image

1. Generate an image from `cover_prompt` (for example the OpenAI or another image node).
2. Add an **Edit Image** node to shrink it:
   - Operation: Resize, width **600 px**, keep the aspect ratio.
   - Format: **JPEG**, quality about **75**.
3. Add an **Extract From File** node (Move File to Base64 String) to turn the binary into base64, into a field called `cover_base64`.

The API accepts JPEG or WebP only, at most **150 KB** (153,600 bytes) after decoding. It never resizes on the server: a picture that is too big or a PNG fails that one game with `cover_invalid`, and the rest of the batch still runs. A `data:image/jpeg;base64,` prefix and line breaks in the base64 text are fine.

`cover_tint` is optional: the tile colour as `#rrggbb`. Leave it out if you do not have one; the tile then shows the neutral tint until you set it in the Review editor.

## 6. Group into batches of at most 10

Use **Aggregate** (or a Code node) to collect the games of one email into a list, then **Split In Batches** / **Loop Over Items** with a batch size of 10 (the API refuses 11 or more). Each request carries one email.

## 7. Send the batch

Add an **HTTP Request** node:

- Method: `POST`
- URL: `https://<your site>/api/v1/games/batch`
- Authentication: the Header Auth credential
- Body: JSON
- Options: Timeout 60000 ms, and Retry On Fail if you like (retries never make copies)

Sample request:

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
      "players_min": 2,
      "players_max": "4",
      "play_time_min": 60,
      "play_time_max": 120,
      "feels": ["strategy"],
      "themes": ["historical"],
      "mechanics": ["resource-management"],
      "cover_base64": "data:image/jpeg;base64,/9j/4AAQ...",
      "cover_tint": "#8A5A3C"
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

`results[i]` always belongs to `games[i]`. Once the key and the request shape pass, the answer is `200` even when every game failed, so read `summary.failed` and each result's `error`.

Warnings never change the status. They look like this:

```json
"warnings": [
  { "code": "tint_ignored" },
  { "code": "unknown_categories", "slugs": ["themes:space-opera"] }
]
```

## 8. Test with a dry run

Send the same request with `"dry_run": true`. Every check runs (key, shape, member match, fields, cover bytes, slugs, whether the name exists, whether a cover would fill) and you get the statuses a real run would give. Nothing is uploaded or saved. Repeats inside one dry run batch read as existing, just as they would for real. A created game has no `game_id` in a dry run.

## Every status and code

| Answer | Meaning | What to do |
|---|---|---|
| `503 batch_api_off` | `BATCH_API_KEY` is unset or shorter than 32 characters | Set it in Vercel and redeploy |
| `401 unauthorized` | Missing or wrong key | Check the Header Auth credential: `Bearer <key>` |
| `405` | Wrong method | `POST` for the batch, `GET` for categories |
| `413 payload_too_large` | Body over 4,000,000 bytes | Smaller covers or fewer games per batch |
| `400 invalid_request` | Not JSON, bad email, `games` not a list, empty, or more than 10 | Read `message` |
| `500 server_error` | The member lookup or the database failed | Retry later; check the Vercel logs (`[batch-add]`) |
| `created` | A new game, with the member as owner (if matched) | Review it |
| `owned_existing` | The name already exists; the member is now an owner | Nothing |
| `exists` | The name already exists and no member matched | Nothing |
| `cover_filled: true` | An existing game had no cover and got this one; it is back in To review | Review the cover |
| `failed` + `invalid_fields` | A field broke a rule; see `fields` | Fix the AI output |
| `failed` + `cover_invalid` | Not JPEG or WebP, not base64, or over 150 KB | Check the Edit Image settings |
| `failed` + `name_zh_taken` | New English name, but the Chinese name belongs to `existing_game_id` | Fix the Chinese name, or use the existing game's English name |
| `failed` + `upload_failed` | The cover upload to storage failed | Retry |
| `failed` + `save_failed` | The database save failed | Retry; check the logs |

Field codes in `fields`: `nameRequired`, `nameLong`, `nameSymbols`, `playersWhole`, `playTimeWhole`, `playersOrder`, `playTimeOrder`, `descriptionLong`, `nameZhLong`, `nameZhSymbols`, `descriptionZhLong`, `notWholeNumber`, `notString`, `tooManyCategories`.

## Good to know

- Retrying a whole batch is safe: names already saved come back as `owned_existing` or `exists`, never as copies.
- An existing game's text, numbers, categories, and cover are never changed. Only an empty cover is filled.
- The submitted email is kept only for games with no matching member, only admins can read it, and it is deleted when you mark the game reviewed.
- Logs hold counts and error codes only, never the email, the key, the cover, or the game details.
