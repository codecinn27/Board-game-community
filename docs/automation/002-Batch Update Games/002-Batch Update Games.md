# 002. Batch Update Games (Postman → ChatGPT → workbench → Postman → Review)

**Date**: 2026-12-13
**Uses**: `GET /api/v1/games/details` and `POST /api/v1/games/batch-update` (spec [0023](../../specs/0023-batch-update-games/index.md))

A manual, repeatable way to fix the details of games that are already on the shelf. Postman pulls what is saved now. ChatGPT writes the fixes. The **update workbench** checks them, shrinks any new covers, and builds the request bodies. Postman sends them. Every game that really changed goes back to the **To review** tab, so you still look at each one.

## Files in this folder

| File | What it is |
|---|---|
| `002-Batch Update Games.md` | This guide (the reference). |
| `batch-update-workbench.html` | The page you use for each run. Open it in Chrome or Edge (double click). It builds the ChatGPT prompt, checks ChatGPT's JSON, shrinks covers, and builds the Postman bodies. |

The Postman requests are in the **same collection** as batch add: `../001-Batch Add Games/postman/batch-add-games.postman_collection.json` (requests 3 and 4). The environment files are the same too.

## The flow at a glance

```
1. Postman "3. Game details"   → the games with gaps (or the ids you pick), as JSON
   │ copy the JSON line from the Console
   ▼
2. Workbench step 1: paste it → "Copy ChatGPT prompt" → paste into chatgpt.com (Search on)
   │ ChatGPT answers with one JSON block (game_id + only the keys to change)
   ▼
3. Workbench step 2: paste the answer → it checks slugs, numbers, lengths
   │ (optional) step 3: covers for the games whose cover you want to replace
   ▼
4. Workbench step 4: "Build bodies" → copy a body → Postman "4. Batch update games"
   │ Send with dry_run = true, read the table, then dry_run = false
   ▼
5. /admin/review → To review → check each game → "Looks right"
```

## How the update works (read this once)

- **A key you leave out stays as it is.** Send only what changes. `{"game_id": 7, "description_zh": "…"}` changes nothing else.
- **A key you send overwrites.** Text and numbers are replaced by what you send.
- **`null` or `""` clears a text or number field** (`name_zh`, `description`, `description_zh`, the four numbers). `name` can't be cleared.
- **Tag groups replace the whole group.** `"mechanics": ["bluffing", "set-collection"]` makes those the only mechanics. `[]` clears the group. `null` keeps the group as saved.
- **An unknown slug is dropped** and reported as a warning (`unknown_categories`). If a list had slugs but none exist, the group keeps its saved tags (warning `group_kept`), so a typo can't wipe a group.
- **A new cover replaces the old one.** The old file goes to the recycle bin (30 days). A missing or blank `cover_base64` keeps the cover. This API can't remove a cover (use the Review editor).
- **A real change sends the game back to To review.** A game whose sent values all match what is saved answers `unchanged` and stays reviewed.
- **The same `game_id` twice** in one body: the first runs, the later ones fail with `duplicate_game_id`.
- **A new `name`** that another game already uses fails with `name_taken` (and that game's id). Same for `name_zh` with `name_zh_taken`.
- Each game is all or nothing. A failed game changes nothing, and the other games still go ahead.

## 0. One-time setup

Same as batch add (see `001-Batch Add Games.md`, section 0): the `BATCH_API_KEY` on the server (at least 32 characters), and the Postman environment with `base_url`, `batch_api_key`, and `dry_run`. The update needs **no email**. Import the collection again so it shows requests 3 and 4.

## 1. Pull the details (Postman request 3)

- `missing=true` (on by default) returns only games with a gap: no Chinese name, no description, no Chinese description, a missing player or time number, no feel, no mechanic, or no cover. Untick it for every game.
- To fix chosen games, tick `ids` and set `1,2,3` (up to 200).
- Send. The **Visualize** tab shows a table. The **Console** prints one line of JSON: copy that line.

## 2. The ChatGPT prompt

The workbench builds this for you from the pasted details. This is the full text, with the game lines shown as an example.

```text
You help me fix the details of board games already on my community board game shelf. For each game I give you its id and what is saved now. Fill the gaps and fix clear mistakes, then give me one JSON block.

Rules for the JSON:
- One JSON code block holding an array with one object per game, in the same order. Each object has "game_id" (the id I gave, a whole number) plus ONLY the keys you want to change.
- Leave a key out when the saved value is already right, or when you do not know it. A missing key keeps the saved value.
- Never send null or "" unless you really want to clear a value. Do not send null to mean "I don't know": leave the key out.
- Keys you may send: "name_zh", "description", "description_zh", "players_min", "players_max", "play_time_min", "play_time_max", "feels", "themes", "mechanics". Send "name" only when the saved English name is clearly misspelled or wrong.
- name_zh: the official Chinese name, or a short natural Simplified Chinese translation.
- description: 2 to 3 plain sentences in English: what players do and why it is fun. No marketing words. Send it only when it is empty or wrong.
- description_zh: the same description in Simplified Chinese.
- Numbers: whole numbers only. Players 1 to 99, play time in minutes 1 to 1440, min no bigger than max. Use what the box, the publisher, or boardgamegeek.com says (bgg_id is the number in boardgamegeek.com/boardgame/<id>).
- feels, themes, and mechanics replace the WHOLE group. When you send one, send the full list for that group, including tags the game already has that are still right. [] clears the group.
- Tags: pick only from the fixed lists below, using the slug exactly as written. Never invent a slug.
- Each game gets exactly 1 feel, 0 to 2 themes (none if no theme fits), and 2 to 4 mechanics.
- If you do not know a game, do not guess: leave it out of the JSON and list it under Questions.

Game feel:
- party-games: Party Games
- competitive: Competitive
- strategy: Strategy
- abstract-strategy: Abstract Strategy
- cooperative: Cooperative

Game theme:
- fantasy: Fantasy
- science-fiction: Science Fiction
- horror: Horror
- mythology: Mythology
- historical: Historical
- adventure: Adventure
- animals: Animals
- nature: Nature
- medieval: Medieval
- exploration: Exploration

Game mechanics:
- trading: Trading (Swap goods or make deals with other players.)
- resource-management: Resource Management (Spend and save limited resources wisely.)
- engine-building: Engine Building (Build a setup that helps you generate passive resources.)
- combo-building: Combo Building (Chain cards or actions so they boost each other.)
- area-control: Area Control (Compete to hold more of the board than the others.)
- social-deduction: Social Deduction (Work out who is hiding their role from talk and behavior.)
- bluffing: Bluffing (Mislead others about what you hold or plan.)
- guessing: Guessing (Guess a hidden answer, word, or number.)
- storytelling: Storytelling (Tell stories or give clues based on pictures and prompts.)
- memory: Memory (Remember what was shown or played earlier.)
- speed-and-reflexes: Speed & Reflexes (Act fast; the quickest hands or eyes win.)
- set-collection: Set Collection (Collect things that form a valuable combination.)
- deck-building: Deck Building (Gradually build and improve your personal deck of cards.)
- worker-placement: Worker Placement (Place your workers on spaces to perform actions.)
- drafting: Drafting (Choose cards or items from a shared selection.)
- push-your-luck: Push Your Luck (Keep going for a bigger reward, but risk losing it all.)
- voting: Voting (Players vote to decide the outcome.)
- dice-rolling: Dice Rolling (Roll dice to decide what happens.)
- bidding: Bidding (Offer a price or value to win something.)
- route-building: Route Building (Connect places by building routes.)

Games (one JSON object per line, what is saved now):
{"game_id":12,"name":"Pinocchio","name_zh":null,"description":"…","description_zh":null,"players_min":2,"players_max":4,"play_time_min":null,"play_time_max":null,"feels":[],"themes":[],"mechanics":[],"bgg_id":null}

Give me, in this order:
1. The JSON code block, with nothing else inside it.
2. A short table of each game and what you changed, with one line of reasoning for any weak fit.
3. Questions, for games you are unsure about.
```

The slug lists above match what `GET /api/v1/categories` returns today. If you add a tag in the database, run Postman request 1 and update `LISTS` in the workbench (and this guide).

What ChatGPT should answer, for the example game:

```json
[
  {
    "game_id": 12,
    "name_zh": "木偶奇遇记",
    "description_zh": "玩家轮流……",
    "play_time_min": 20,
    "play_time_max": 30,
    "feels": ["party-games"],
    "mechanics": ["set-collection", "bluffing"]
  }
]
```

## 3. The workbench

1. Open `batch-update-workbench.html`.
2. **Step 1:** paste the details JSON, press **Copy ChatGPT prompt**, paste it into chatgpt.com (Search on).
3. **Step 2:** paste ChatGPT's whole answer. Red lines are errors (fix the JSON or ask ChatGPT again). Orange lines are warnings (an unknown slug, a group that will keep its saved tags, a feel count that is not 1).
4. **Step 3 (optional):** for a game whose cover you want to replace, click its tile and paste or drop the box image. It becomes WebP, about 80 KB, never over 150 KB, with a tint. A tile left empty keeps the game's current cover.
5. **Step 4:** press **Build bodies**. Each body holds at most 10 games and stays well under the 4 MB cap. Copy one.

## 4. Postman request 4

1. Paste the body into the request body (replace everything).
2. Set `dry_run` to `true` in the environment and **Send**. Read the table in the **Visualize** tab: each game's `status` (`updated` or `unchanged`), the keys it would change (`changed`), and any warning. A real change on a reviewed game also lists `reviewed`, because the game would go back to To review.
3. If it looks right, set `dry_run` to `false` and **Send** again.

### Statuses and errors

| Status | Meaning |
|---|---|
| `updated` | Something really changed. `changed` lists the keys. The game is on To review. |
| `unchanged` | Every sent value matched what is saved. Nothing was written. |
| `failed` | Nothing changed for this game. `error` says why. |

| Error | What to do |
|---|---|
| `invalid_fields` | `fields` names each bad key and the code (`gameIdRequired`, `notWholeNumber`, `notString`, `playersOrder`, `playTimeOrder`, `nameRequired`, `nameLong`, `nameSymbols`, `descriptionLong`, `nameZhLong`, `nameZhSymbols`, `descriptionZhLong`, `playersWhole`, `playTimeWhole`, `tooManyCategories`). Fix the body. `playersOrder` also appears when a sent max is below the saved min. |
| `cover_invalid` | The cover is not base64 WebP or JPEG, or is over 150 KB. Run it through the workbench. |
| `duplicate_game_id` | The same `game_id` was already in this body. |
| `not_found` | No game has that id. |
| `name_taken`, `name_zh_taken` | Another game has that name. `existing_game_id` says which. |
| `upload_failed`, `save_failed` | A server problem. Send the same body again (it is safe to repeat). |

| Warning | Meaning |
|---|---|
| `unknown_categories` | These slugs don't exist and were dropped. |
| `group_kept` | A tag group had slugs but none exist, so the saved tags stay. |
| `tint_ignored` | A tint was sent without a new cover, or it was not `#rrggbb`. |

Whole request errors: `401` wrong key, `503` the API is off (key unset or under 32 characters), `413` body over 4 MB, `400` the body shape is wrong (the message says how).

## 5. Review

Open `/admin/review`, **To review**. Check each updated game and press **Looks right**. If a value is wrong, open the editor and fix it there, or send a new update.

## Troubleshooting

- **`404` on the new requests:** the server you point at has not been deployed with spec 0023 yet.
- **Everything says `unchanged`:** the values you sent equal what is saved. Check that you sent the keys you meant to.
- **A group did not change and shows `group_kept`:** every slug in that list was unknown. Check spelling against the lists.
- **A cover did not change:** a blank or missing `cover_base64` keeps the cover. Add the image in workbench step 3.
- **Chinese text looks garbled in Postman:** the body must be UTF-8 (the default). Paste it from the workbench, not through a Windows terminal.
- **The old cover file is still in the `covers` bucket:** the move to the recycle bin follows the save. If it failed, the server log has `move cover to covers-trash`. The game itself is fine.
