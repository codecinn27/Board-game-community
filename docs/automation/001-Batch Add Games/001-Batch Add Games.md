# 001. Batch Add Games (Excel → ChatGPT → Postman → Review)

**Date**: 2026-12-05
**Uses**: `POST /api/v1/games/batch` (spec [0020](../../specs/0020-batch-add-games/index.md))

A manual, repeatable way to add a list of games from the Excel sheet. ChatGPT finds the real box art and writes the details and tags in one answer. The **workbench** page shrinks the covers and builds the request bodies. Postman sends them. You check every game in Review.

## Update: 2026-12-16

- Two games may now share a Chinese name; `name_zh_taken` is gone.
- Step 3 of the workbench can load the BGG ranks CSV, and the bodies now carry `bgg_rank` next to `bgg_id`.

## Update: 2026-12-05

- Covers are made as WebP (about 80 KB, at most 150 KB) instead of JPEG.
- Bodies say `"dry_run": {{dry_run}}`, so dry run and real run are switched in the Postman environment only.
- The API names each cover file after the game (`pinocchio.webp`), with `-2`, `-3` for a taken name.

## Files in this folder

| File | What it is |
|---|---|
| `001-Batch Add Games.md` | This guide (the reference). |
| `batch-add-workbench.html` | The page you use for each run. Open it in Chrome or Edge (double-click it). It builds the ChatGPT prompt, shrinks the covers, checks the JSON, and builds the Postman bodies. |
| `postman/batch-add-games.postman_collection.json` | The Postman collection: *Categories* and *Batch add games*, with the pre-request and test scripts. |
| `postman/local.postman_environment.json` | The environment for `http://localhost:3000`. |
| `postman/production.postman_environment.json` | The environment for `https://tabletop.ianhee.com`. |

## The flow at a glance

```
Excel rows (No, Boardgame name, Owner, Added)
  │ copy the rows with their header
  ▼
1. Workbench step 1: paste the rows → "Copy ChatGPT prompt"
  │ paste into chatgpt.com (Search on)
  ▼
   ChatGPT answers with (a) the real box images and (b) one JSON block (details + tags)
  │
  ├─► 2. Covers: Copy image → click the tile → Ctrl+V   (or save to a folder named 1.png, 2.jpg … and "Load folder")
  │      the workbench turns each one into a WebP ≤ 600 px wide, about 80 KB, and picks a tint
  │
  └─► 3. Details: paste the JSON block → the workbench checks the slugs, numbers, and lengths
  ▼
4. Workbench "Build bodies" → copy a body → Postman "Batch add games" → Send (dry run) → Send (real)
  ▼
5. /admin/review → To review → check each game → "Looks right" → set Added = TRUE in Excel
```

### Why it is built this way

- **One ChatGPT message, not two.** The cover search and the details and tags come back in one answer, so there's one copy and paste less.
- **Tags go in the request body, not SQL.** The batch API takes `feels`, `themes`, and `mechanics` slugs, and links them in the same transaction as the game. New games have no id yet, so the old "SQL per game id" prompt doesn't fit here. Unknown slugs are dropped and reported as the warning `unknown_categories`.
- **The covers are shrunk in the browser, not in Postman.** Postman's scripts can't read files from your disk or resize images. The API only accepts **JPEG or WebP up to 150 KB** (153,600 bytes), and ChatGPT and Google images are usually PNGs of 1 to 2 MB. The workbench resizes on a canvas, saves it as WebP, and puts the finished base64 into the body, so the Postman script only checks it.
- **Base64 carries the image, Storage keeps it as a file.** The API decodes the base64 back to the exact bytes and uploads them to the `covers` bucket. It never converts, so the format is decided in the workbench. The file is named after the game: `Pinocchio` → `pinocchio.webp`, `Snow White and the Eleven Dwarfs` → `snow-white-and-the-eleven-dwarfs.webp`. If that name is taken, it becomes `pinocchio-2.webp` (never overwritten), and a Chinese-only name gets a random id. The database keeps only the file name in `games.cover_path`.
- **No emails in files.** A body carries `"email": "{{email_ian_hee}}"`, and Postman fills it from the environment. The API matches that email to a member account, and that member becomes the owner.
- **Dry run or real run is one environment switch.** Every body says `"dry_run": {{dry_run}}`, so you flip `true`/`false` in the Postman environment and never edit the body. The pre-request script also refuses to send unless the variable is exactly `true` or `false`, so you can't do a real run by accident.

## 0. One-time setup

### Server

1. **Key.** Make a key of at least 32 random characters: `openssl rand -base64 48`.
   - Local: put it in `.env.local` as `BATCH_API_KEY=...`, then restart `pnpm dev`.
   - Production: add it in Vercel → Project → Settings → Environment Variables → `BATCH_API_KEY`, **Production only**, then redeploy.
2. **Migration.** Local dev talks to the **same hosted Supabase project** as production, so a local run writes real rows. The migration `20261203090000_batch_add_games.sql` must be on that project: check with `supabase migration list`, and apply with `supabase db push`.
3. **Production code.** The route exists only on `feat/20-batch-add-games` until it's merged and Vercel deploys. Until then, production answers `404` (the Postman test says so).

### Postman

1. **Import** (File → Import) the three files in `postman/`.
2. In **both** environments, fill in:
   | Variable | Value |
   |---|---|
   | `base_url` | Already set: `http://localhost:3000` or `https://tabletop.ianhee.com`. |
   | `batch_api_key` | The same value as `BATCH_API_KEY` on that server. A secret type, so it is masked. |
   | `dry_run` | `true` or `false`, with no quotes. Bodies use it as `"dry_run": {{dry_run}}`. Keep it `true`; change it to `false` only for the real send, then back again. |
   | `email_ian_hee` | The sign-in email of the member `ian_hee`. |
3. **More owners.** For each new owner name in the sheet, add `email_<owner>`. The owner name is lowercased, and every run of characters that aren't letters or digits becomes `_`, so `Ian Hee` becomes `email_ian_hee`. Workbench step 1 shows the exact variable name for every row.
4. **Optional check.** Send **1. Categories**. The console lists the live slugs. If they differ from the lists in the prompt below, update the lists at the top of the workbench's script (`FEELS`, `THEMES`, `MECHANICS`).

## 1. Excel rows → ChatGPT prompt

1. In Excel, select the header plus the rows to add, then copy them (Ctrl+C). The columns are `No | Boardgame name | Owner | Added`.
2. Open `batch-add-workbench.html` and paste the rows into **step 1**.
   - Rows whose **Added** is `TRUE` are skipped (you can untick that).
   - Each **No** must be unique: it's how the covers and the JSON are matched back to a row.
3. Press **Copy ChatGPT prompt**, open chatgpt.com, choose a model with **Search** on, and paste the prompt.

The prompt the workbench builds (the game list at the end is filled in from your rows):

```text
You help me add board games to my community board game shelf. Do two jobs for the games listed at the end.

JOB 1: Find the real box cover
For each game, check these 4 websites in this order. As soon as one of them has the game with a good box image, stop: use that one image and do not search the rest. I need exactly 1 image per game.
1. Zatu: https://zatu.com/products (search for the game on this page and open its product page; use its box image).
2. Board Game Rules: https://board-game-rules.com/boardgames (search for the game and open its page; use its box image).
3. Meeples: https://meeples.com.my/store/item_list.php?mode=v (a Malaysian shop with many Chinese and Taiwan editions). Find the game with a web search for "site:meeples.com.my <game name>" (try the Chinese name too) or the shop's search at https://meeples.com.my/store/advance_search.php, then open its page (https://meeples.com.my/store/item_details.php?iid=<id>). Use the full size box image, https://meeples.com.my/image_items/<id>_1.jpg, not the small m_ or tn_ copies.
4. Boardgamecafe: https://boardgamecafe.biz/ (a Malaysian shop). Find the game with a web search for "site:boardgamecafe.biz <game name>" or the shop's search at https://boardgamecafe.biz/shopsearch.asp, then open its page (https://boardgamecafe.biz/products/<id>-<name>/). Use the full size box front, the file ending in _BoxFront.jpg (or .png), not the small copy ending in TB or Tb.
- If the name I gave is Chinese, or the game is a Chinese edition (for example 黄牌（中国版）), check Meeples first, then the others in order. The same stop rule applies.
- Only if none of the 4 websites has the game: web search (the publisher's site, a shop, or BoardGameGeek) for one image.
- It must be the published box art, front side only. Not fan art, not an AI image, not a photo of the game on a table, not a different game with a similar name.
- Prefer the edition whose title matches the name I gave (for example the Chinese edition if the name is Chinese).
- Never make an image. Do not use image generation, and do not draw, recreate, redraw, upscale, enhance, crop, recolour, translate, add text to, or clean up any picture. A picture that is not the original file from the website is useless to me, even if it looks right.
- Show each image exactly as the website hosts it, straight from its direct image link. No screenshot, no collage, no re-saved or processed copy.
- Under each image give the page you found it on (zatu, board-game-rules, meeples, boardgamecafe, or the fallback source) and the direct image link (the image file itself, usually ending in .jpg, .png, or .webp), so I can open the original myself.
- If you cannot show the original image in the chat, give only the two links and write "Image not shown". Never show a made or edited stand-in.
- Label each image with the game's No, for example "No 1: Snow White x Eleven Dwarfs".
- If you cannot find a real box image you are sure of, say so. Do not show a guess.
- End Job 1 with the line "No image here was generated or edited by AI." only if that is true. If it is not, say which images were and remove them.

JOB 2: Write the game details as JSON
One JSON code block holding an array with one object per game, in the same order, with exactly these keys:
{
  "no": <the No I gave>,
  "name": "<the official English name; keep my spelling if there is no official English name>",
  "name_zh": "<the official Chinese name, or a short natural Simplified Chinese translation; null if unsure>",
  "description": "<2 to 3 plain sentences in English: what players do and why it is fun. No marketing words.>",
  "description_zh": "<the same description in Simplified Chinese>",
  "players_min": <whole number or null>,
  "players_max": <whole number or null>,
  "play_time_min": <minutes, whole number or null>,
  "play_time_max": <minutes, whole number or null>,
  "feels": ["<slug>"],
  "themes": ["<slug>"],
  "mechanics": ["<slug>"],
  "bgg_id": <the number from the game's boardgamegeek.com/boardgame/<id> page, or null if you did not open that page>
}
Numbers: whole numbers only, players 1 to 99, play time 1 to 1440 minutes, min no bigger than max. Use what the box or publisher says. Use null if you do not know.

Tags: pick only from the fixed lists below, using the slug exactly as written.
- Each game gets exactly 1 feel, 0 to 2 themes (none if no theme fits), and 2 to 4 mechanics.
- Never invent a slug. If nothing fits a group, leave that list empty.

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

If you do not know a game, do not guess. Keep its object with the name, null details, and empty tag lists, and list it under Questions.

Give me, in this order:
1. The cover images (Job 1): exactly one per game, each the untouched original from its website.
2. The JSON code block (Job 2), with nothing else inside the code block.
3. A short table of each game and the tags you chose, with one line of reasoning for any weak fit.
4. Questions, for games you are unsure about.

Games (No | name):
1 | Snow White x Eleven Dwarfs
2 | Pinocchio
3 | Pilgrim Poker
```

## 2. Covers (the real box art)

ChatGPT's answer shows each image with its No. For each game, use one of these:

- **Paste (fastest):** right-click the image in ChatGPT, choose **Copy image**, click the game's tile in workbench step 2, then press **Ctrl+V**. The next empty tile is selected for you.
- **Drop:** drag a saved image file onto its tile.
- **Folder:** save the images into your covers folder named by the No (`1.png`, `02.jpg`, `3-pilgrim-poker.webp`), then press **Load folder…** or **Load files…**. Files are matched by the number at the start of the name.

Each image is resized to at most 600 px wide and saved as **WebP**, aiming for **about 80 KB**. The quality steps down first, then the width (never below 360 px). An image that still can't reach 80 KB keeps its sharpest version under the API's 150 KB cap. The tile shows the format, size, and dimensions. A browser that can't make WebP falls back to JPEG, so use Chrome or Edge. Transparent areas become white. The average colour becomes `cover_tint`: change it with the colour box on the tile if you want. The site shows covers as squares anchored to the top, so a box front that's a little taller than wide is fine.

Check each image yourself: it must be the **front of the real box**, the same edition, and not a table photo or a lookalike game. If ChatGPT finds no image, leave the tile empty. The game is added with a tint tile, and you can add a cover later in the Review editor.

## 3. Details and tags (ChatGPT's JSON)

Copy the JSON code block from the answer into workbench **step 3**. Pasting the whole answer also works, because the page finds the array.

The workbench checks each game the same way the API does:

| Field | Rule |
|---|---|
| `name` | Required, 1 to 200 characters, with at least one letter or digit. ChatGPT may correct it to the official English name, and the table then shows your Excel spelling under it. The API finds existing games by this name (ignoring case, spaces, and punctuation), so the official name avoids duplicates. |
| `name_zh` | Optional, 1 to 200 characters. Two games may share a Chinese name. |
| `description`, `description_zh` | Optional, at most 4000 characters each. |
| `players_min`, `players_max` | Whole numbers from 1 to 99, with min ≤ max. Null means unknown. |
| `play_time_min`, `play_time_max` | Whole minutes from 1 to 1440, with min ≤ max. |
| `feels`, `themes`, `mechanics` | Slugs from the fixed lists only (an unknown slug is a red error here). The aim is 1 feel, 0 to 2 themes, and 2 to 4 mechanics (shown as yellow warnings). |
| `bgg_id` | Optional. The number from `boardgamegeek.com/boardgame/<id>`. It links the game to BGG ("Powered by BGG" plus a "View on BGG" link), and the API finds an existing game by it before the name. A wrong id links the wrong page, so leave it null when unsure. |

**BGG ranks.** Press **Load BGG ranks CSV** and choose `boardgames_ranks_BGG_2026.csv` (again each time you open the page). A game is matched by ChatGPT's `bgg_id` when the CSV name for that id agrees, otherwise by its exact English name, which also fills or corrects the id. If an id points at a different title and no name matches, neither field is sent unless you tick **use ChatGPT's id**. Unranked games get `bgg_id` only. Without the CSV, `bgg_id` is sent as ChatGPT gave it and no rank is sent. The API keeps a rank that a game already has.

Red lines block step 4; yellow ones are only hints. Read ChatGPT's **Questions** part too. For a game it didn't know, fix that game's JSON by hand in the text box, or remove its row from step 1 and add it alone later.

## 4. Postman

1. In the workbench, press **Build bodies**. You get **one body per owner** with **at most 10 games** each (the API's limit). Each body is about 50 to 200 KB per game with a cover, well under the 4 MB cap.
2. Press **Copy body**. In Postman, open **2. Batch add games** → **Body** → **raw**, select everything, and paste.
3. Pick the **local** environment, keep `dry_run = true`, and press **Send**. The body holds `"email": "{{email_ian_hee}}"` and `"dry_run": {{dry_run}}`, and Postman fills in both from the environment. Postman underlines `{{dry_run}}` in red because it has no quotes. That's expected: it becomes `true` or `false` when you send. The downloaded `.json` file is not plain JSON for the same reason.
   - Open the **Visualize** tab in the response. Every game should say `created`, or `owned_existing` if it's already on the shelf, in which case only the owner is added.
   - `member` must be `matched`. If it's `unmatched`, the email isn't an active member: fix `email_<owner>` before the real run.
4. Set `dry_run = false`, press **Send** again (the real run), then set `dry_run` back to `true`.
5. Open the **Console** (bottom left). It prints the **Added column** as `No<Tab>TRUE/FALSE` lines, in row order, ready to paste back into Excel.
6. Production: the same body, the **production** environment, the same dry run and then real run.

### What the scripts do

**Pre-request** (runs before every send):
- It stops with a clear message when the key is missing, the body isn't JSON, the owner email variable isn't set, there are 0 or more than 10 games, a game has no name, or a cover isn't JPEG or WebP or is over 150 KB.
- It requires `dry_run` to be `true` or `false`, applies it (even over a literal `true` or `false` in an older body), fills in the email, and logs `DRY RUN` or `REAL RUN` with the email masked.

**Tests** (run after the response):
- They check that the status is 200, that the member matched, and that no game failed.
- They explain 400, 401, 404, 405, 413, and 503.
- They draw a results table with links to each new game, and print the Excel Added column.

The scripts live in the collection file. These copies are for reading only:

<details>
<summary>Pre-request script</summary>

```js
// Batch add games: checks the pasted body before it is sent.
// The body holds "email": "{{email_<owner>}}" and "dry_run": {{dry_run}}; Postman fills both from the environment.
// The covers are already base64 WebP (or JPEG) made by batch-add-workbench.html (Postman cannot read or shrink files).
const MAX_GAMES = 10;
const MAX_COVER_BYTES = 153600;

const original = (pm.request.body && pm.request.body.raw) || "";
const raw = pm.variables.replaceIn(original);

// dry_run must be true or false: the body only becomes valid JSON once {{dry_run}} is filled in.
const dryRunText = String(pm.variables.get("dry_run") ?? "").trim().toLowerCase();
if (dryRunText !== "true" && dryRunText !== "false") {
  throw new Error('Set dry_run in the environment to true or false (found "' + dryRunText + '").');
}
const dryRun = dryRunText === "true";

if (!pm.variables.get("batch_api_key")) {
  throw new Error("Set batch_api_key in the environment (the same value as BATCH_API_KEY on the server).");
}

let body;
try {
  body = JSON.parse(raw);
} catch (e) {
  throw new Error("The body is not JSON. Paste a body from step 4 of the workbench.");
}
if (!body || typeof body !== "object" || Array.isArray(body)) {
  throw new Error("The body must be a JSON object.");
}

if (typeof body.email !== "string" || body.email.indexOf("{{") !== -1 || body.email.indexOf("@") === -1) {
  const found = /\{\{(email_[a-z0-9_]+)\}\}/.exec(original);
  const wanted = found ? found[1] : "email_<owner>";
  throw new Error(`Owner email missing: add ${wanted} to the environment.`);
}

const games = Array.isArray(body.games) ? body.games : [];
if (games.length < 1 || games.length > MAX_GAMES) {
  throw new Error(`games must hold 1 to ${MAX_GAMES} entries (found ${games.length}).`);
}

games.forEach((game, i) => {
  const label = `No ${game.no ?? i + 1} (${game.name ?? "no name"})`;
  if (typeof game.name !== "string" || game.name.trim() === "") {
    throw new Error(`${label}: name is missing.`);
  }
  if (game.cover_base64) {
    const clean = String(game.cover_base64)
      .replace(/^data:image\/[a-z0-9.+-]+;base64,/i, "")
      .replace(/\s+/g, "");
    const padding = clean.endsWith("==") ? 2 : clean.endsWith("=") ? 1 : 0;
    const bytes = (clean.length / 4) * 3 - padding;
    const jpeg = clean.startsWith("/9j/");
    const webp = clean.startsWith("UklGR");
    if (!jpeg && !webp) {
      throw new Error(`${label}: the cover is not JPEG or WebP. Run it through the workbench.`);
    }
    if (bytes > MAX_COVER_BYTES) {
      throw new Error(`${label}: the cover is ${Math.round(bytes / 1024)} KB, over 150 KB.`);
    }
  }
});

// The environment decides, even when an older body has a literal true or false.
body.dry_run = dryRun;

pm.request.body.update({
  mode: "raw",
  raw: JSON.stringify(body),
  options: { raw: { language: "json" } },
});
pm.variables.set("sent_nos", JSON.stringify(games.map((g, i) => g.no ?? i + 1)));

const masked = body.email.replace(/^(.).*(@.*)$/, "$1***$2");
console.log(`${dryRun ? "DRY RUN" : "REAL RUN"} → ${pm.variables.get("base_url")}: ${games.length} game(s) for ${masked}`);
```

</details>

<details>
<summary>Tests script</summary>

```js
// Batch add games: explains errors, shows a results table (Visualize tab),
// and prints the Excel "Added" column in row order (Console).
const code = pm.response.code;
const hints = {
  400: "The body shape is wrong: read the message below.",
  401: "Wrong key: batch_api_key must equal BATCH_API_KEY on the server.",
  404: "No such route: this server does not have the batch API deployed yet.",
  405: "Use POST.",
  413: "The body is over 4 MB: split it into smaller batches.",
  503: "The API is off: BATCH_API_KEY is unset or shorter than 32 characters on the server.",
};

pm.test("HTTP 200", () => pm.expect(code).to.eql(200));

if (code !== 200) {
  console.warn(hints[code] || "Unexpected answer.", pm.response.text());
} else {
  const res = pm.response.json();
  const nos = JSON.parse(pm.variables.get("sent_nos") || "[]");
  const base = pm.variables.get("base_url");

  pm.test("Owner email matched a member", () => pm.expect(res.member).to.eql("matched"));
  pm.test("No game failed", () => pm.expect(res.summary.failed).to.eql(0));

  const rows = res.results.map((r) => {
    const id = r.game_id ?? r.existing_game_id ?? null;
    let added = r.status === "created" || r.status === "owned_existing" ? "TRUE" : r.status === "exists" ? "CHECK" : "FALSE";
    if (res.dry_run) added = "(dry run)";
    return {
      no: nos[r.index] ?? r.index + 1,
      name: r.name,
      status: r.status,
      id: id ?? "",
      link: id && !res.dry_run ? `${base}/en/games/${id}` : "",
      cover: r.cover_filled === true ? "filled" : "",
      error: r.error ? r.error + (r.fields ? " " + JSON.stringify(r.fields) : "") : "",
      warnings: (r.warnings || []).map((w) => w.code + (w.slugs ? ": " + w.slugs.join(", ") : "")).join("; "),
      added,
    };
  });

  console.log(
    `${res.dry_run ? "DRY RUN" : "REAL RUN"} member=${res.member} ` +
      `created=${res.summary.created} owned_existing=${res.summary.owned_existing} exists=${res.summary.exists} failed=${res.summary.failed}`,
  );
  if (!res.dry_run) {
    console.log("Added column for Excel (No order):\n" + rows.map((r) => `${r.no}\t${r.added}`).join("\n"));
  }

  const template = `
    <style>
      body{font-family:system-ui,sans-serif;font-size:13px} table{border-collapse:collapse;width:100%}
      th,td{border-bottom:1px solid #ddd;padding:6px;text-align:left;vertical-align:top}
      .created,.owned_existing{color:#2f7d4f;font-weight:600} .exists{color:#a86a00;font-weight:600} .failed{color:#b3261e;font-weight:600}
    </style>
    <p><b>{{mode}}</b> · member <b>{{member}}</b> · created {{s.created}} · owned_existing {{s.owned_existing}} · exists {{s.exists}} · failed {{s.failed}}</p>
    {{#if unmatched}}<p class="failed">The email matched no active member: games were saved with no owner. Fix email_&lt;owner&gt; first, or set the owner in Review.</p>{{/if}}
    <table><tr><th>No</th><th>Name</th><th>Status</th><th>Game</th><th>Error</th><th>Warnings</th><th>Added</th></tr>
    {{#each rows}}<tr><td>{{no}}</td><td>{{name}}</td><td class="{{status}}">{{status}}{{#if cover}} · cover {{cover}}{{/if}}</td>
      <td>{{#if link}}<a href="{{link}}">{{id}}</a>{{else}}{{id}}{{/if}}</td><td>{{error}}</td><td>{{warnings}}</td><td>{{added}}</td></tr>{{/each}}
    </table>`;
  pm.visualizer.set(template, {
    mode: res.dry_run ? "DRY RUN (nothing saved)" : "REAL RUN",
    member: res.member,
    unmatched: res.member !== "matched",
    s: res.summary,
    rows,
  });
}
```

</details>

### Statuses and errors

| Result | Meaning | What to do |
|---|---|---|
| `created` | A new game, unreviewed, with a "Via form" label, owned by the member. | Review it. |
| `owned_existing` | The game already exists (same name or BGG id); the member was added as an owner. Nothing else changed, except an empty cover is filled (`cover_filled: true`), which sends the game back to To review. | Nothing, or review the cover. |
| `exists` | The game exists, but the email matched no member, so no owner was added. | Fix the email and send again, or set the owner in Review. |
| `failed` + `invalid_fields` | A field broke a rule; `fields` names it (for example `players_min: playersOrder`). | Fix the JSON in step 3, rebuild, and send again. Earlier games are safe to resend: they come back as `owned_existing`. |
| `failed` + `cover_invalid` | The cover isn't JPEG or WebP, or is over 150 KB. | Put it through the workbench again. |
| `failed` + `upload_failed` / `save_failed` | A Storage or database error. | Send again; if it repeats, check the Vercel logs (`[batch-add]`). |
| warning `unknown_categories` | A slug isn't in its list, so it was dropped. The game is still saved. | Add the right tag in Review. |
| warning `tint_ignored` | The tint wasn't `#rrggbb`. | Nothing. |
| HTTP 401 / 503 / 404 / 413 / 400 | Wrong key / the API is off / no route on this server / body too big / bad shape. | See the Postman console hint. |

Sending the same body twice never makes copies: the second time each game reads as `owned_existing`.

## 5. Review in the browser

Open **https://tabletop.ianhee.com/en/admin/review** (local: `http://localhost:3000/en/admin/review`). The new games wait under **To review** with a **Via form** label. For each one:

| Check | What to look for |
|---|---|
| Cover | The real front of the box, the right edition, not badly cropped at the top. |
| Names | The English name is the official one. The Chinese name is right, or empty. |
| Numbers | The players and play time match the box. |
| Description | Short and true in both languages, with no made-up rules. |
| Tags | 1 feel, 0 to 2 themes, 2 to 4 mechanics, all of which fit. |
| Owner | The right member owns it. An email with **(no account)** means no member matched: set the owner in the editor. |
| BGG | If a `bgg_id` was sent, open **View on BGG** on the game sheet and check it's the same game. |

If it's right, press **Looks right**. If not, edit it, then **Save and looks right**. Then set **Added = TRUE** in Excel (or paste the column from the Postman console).

## Troubleshooting

| Symptom | Fix |
|---|---|
| The pre-request says "Owner email missing: add email_x" | Add that variable to the current environment. |
| `401 unauthorized` | `batch_api_key` doesn't equal the server's `BATCH_API_KEY`. Restart `pnpm dev` after editing `.env.local`. |
| `503 batch_api_off` | The server's `BATCH_API_KEY` is empty or shorter than 32 characters (on Vercel it's Production only, so previews are always off). |
| `404` on production | feat/20 isn't deployed yet. |
| `save_failed` on every game | The migration isn't on the database: run `supabase db push`. |
| Ctrl+V does nothing in step 2 | Click a tile first, and copy the image itself (**Copy image**), not its link. |
| Dragging an image straight from ChatGPT fails | Browsers block that. Use Copy image and Ctrl+V, or save the file first. |
| The workbench lost the images after a reload | Only the text is saved (in local storage). Paste the images again. |
| The category lists changed | Send **1. Categories** and update `FEELS`, `THEMES`, and `MECHANICS` in the workbench script and in this guide. |
