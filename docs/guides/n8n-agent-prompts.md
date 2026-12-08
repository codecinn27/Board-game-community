# n8n agent prompts: build the board game workflow one node at a time

This splits [n8n-agent-plan.md](n8n-agent-plan.md) into small prompts for the AI agent inside n8n. Each prompt adds **one node**. Paste them in order, one per message. After each one, run the workflow (or just that node) and compare the output with the prompt's **Check** line before you paste the next prompt.

## Before prompt 0 (you do these by hand)

1. **Credentials.** The n8n agent cannot create credentials (they hold secrets), so you make them. Use these exact names, because the prompts refer to them:
   - `Google Sheets account`: Google Sheets OAuth2, signed in with the Google account that owns the sheet.
   - `OpenAI account`: your OpenAI API key (used only for the game text now, never for pictures).
   - `Board game batch key`: **Bearer Auth**, Token = your `BATCH_API_KEY` (just the key, n8n adds `Bearer `).
   - `BGG token`: **Bearer Auth**, Token = your BoardGameGeek XML API token (from your registered non commercial BGG app; register with the VPN on). Only stage 7 needs it.
   If Bearer Auth is not in the main Credentials list, create it from inside any HTTP Request node: **Authentication: Generic Credential Type → Generic Auth Type: Bearer Auth → Create new credential**, then rename it.
2. **Sheet:** type `Status` into cell `D1` of the `Form responses 1` tab.
3. **Workflow settings** (⋯ → Settings): Execution Order **v1 (recommended)**. The design depends on it.
4. **Backend:** the batch API must be live (migration pushed, site deployed, `BATCH_API_KEY` set in Vercel). Until it is, you can build stages 1 and 3, but the HTTP checks will fail. Testing against `pnpm dev` on your PC while n8n runs in Docker: use `http://host.docker.internal:3000` as `base_url`, not `localhost`.
5. **VPN:** BGG (and its image server) is blocked in Malaysia. Keep the VPN on whenever the workflow runs stage 7.

## The finished shape

```
Manual Trigger → Config → Get categories → Read rows → Split into games → Only games
  → Build pre check batches → Pre check dry run → Mark pre check
        ├─(top)    Needs AI → Write game details → Clean details → Build detail batches
        │           → Detail dry run → Apply detail check
        │               └─ (stage 7, later) Needs cover → BGG search → Pick BGG match
        │                    → BGG details → Pick image → Download cover → Shrink cover
        │                    → Cover to base64 → Check cover
        └─(bottom) Build final batches → Final dry run → Send-ready batches
                    → Send batch → Summarise per row → Write status
```

The top branch must sit **above** the bottom branch on the canvas, so it runs first.

| Stage | Prompts | Works end to end after it? |
|---|---|---|
| 1. Read the sheet | 1 to 6 | reads and splits games |
| 2. Pre check names | 7 to 9 | knows which games are already saved |
| 3. AI details | 10 to 12 | writes details for new games |
| 4. Check details | 13 to 15 | details pass the backend's rules |
| 5. Send | 16 to 19 | **yes: text only games reach Supabase** (keep `dry_run_only` on until you trust it) |
| 6. Write back | 20 to 21 | yes, with a status per sheet row |
| 7. Covers from BGG (add later) | C1 to C9 | yes, with real box art and the BGG id |

---

## Prompt 0 · context (paste first, no node)

```
We will build one n8n workflow together, ONE NODE PER MESSAGE. In each message I name exactly
one node to add. Add only that node, connect it as I say, use the exact node name I give (later
Code nodes refer to nodes by name), and do not add, rename, or rewire anything else. If something
I ask is impossible, tell me instead of working around it.

Goal: I start the workflow by hand. It reads new rows from a Google Sheet where each row is one
member's email plus a list of board game names. For each game it asks my backend whether the game
already exists; only new games go to OpenAI for their details (text only, no pictures). Covers are
the real box art from BoardGameGeek (BGG), found through BGG's official XML API. It checks
every game against my backend's rules with a dry run, sends them in batches to my batch API, and
writes a status back into the sheet.

My backend:
- GET  {base_url}/api/v1/categories  → { feels: [...], themes: [...], mechanics: [...] },
  each entry { slug, name_en, name_zh, description_en }.
- POST {base_url}/api/v1/games/batch → body { email, dry_run, games: [ up to 10 ] }.
- Both use the Bearer Auth credential "Board game batch key".
- BGG: GET https://boardgamegeek.com/xmlapi2/search and /xmlapi2/thing answer XML and use the
  Bearer Auth credential "BGG token". BGG may answer 202 or 429 (busy): retry, one request at a time.
  The credentials already exist; never create or edit credentials, only select them by name.
- Answers 401/503/413/400 are fatal: stop the workflow. Otherwise 200 with
  { dry_run, member: "matched"|"unmatched", summary, results: [ { index, name, status,
  game_id?, existing_game_id?, cover_filled?, error?, fields?, warnings } ] }.
  results[i] belongs to games[i]. status is created | owned_existing | exists | failed.
  Errors: invalid_fields (with a fields map), cover_invalid, name_zh_taken, upload_failed, save_failed.
- dry_run: true checks everything and saves nothing. Sending a game twice never makes a copy.

Rules per game: name required, 1 to 200 chars with at least one letter/digit/Chinese character;
name_zh same rule, optional; description and description_zh up to 4000 chars; players_min/max
whole numbers 1 to 99, play_time_min/max whole minutes 1 to 1440, min not above max; feels/themes/
mechanics arrays of known slugs, up to 30 each; cover_base64 JPEG or WebP, at most 153600 bytes
decoded; cover_tint "#rrggbb"; bgg_id a whole number (the BGG id of the matched game). Unknown
values are left out, never 0 or text in number fields.

Privacy: never send a member's email to OpenAI or BGG. Only game names go to OpenAI and BGG.
No AI image generation anywhere in this workflow.

Reply "ready" and wait for my first node.
```

---

## Stage 1 · Read the sheet

### Prompt 1 · Manual Trigger

```
Add node 1: a Manual Trigger named "Manual Trigger". Nothing else.
```
**Check:** one node on the canvas.

### Prompt 2 · Config

```
Add node 2: an Edit Fields (Set) node named "Config", connected after "Manual Trigger".
Mode: manual mapping, keep only these fields:
- base_url (string): https://REPLACE-WITH-MY-SITE   (no trailing slash)
- sheet_id (string): 1mN1daJakUskusBglveBsAbEt9uCHULpQiYpG9yh6Xq8
- sheet_name (string): Form responses 1
- email_column (string): Email address
- games_column (string): 桌游 (请填写你的答案）
- status_column (string): Status
- dry_run_only (boolean): true
- max_games_per_run (number): 60
- chat_model (string): gpt-4.1-mini
- bgg_base (string): https://boardgamegeek.com/xmlapi2
Copy games_column exactly: the opening bracket is half width "(" and the closing one is full width "）".
```
**Check:** run it; one item with the ten fields. Then replace `base_url` with your real site (or `http://host.docker.internal:3000` to test against `pnpm dev` from n8n in Docker) and change `chat_model` if you prefer another OpenAI model.

### Prompt 3 · Get categories

```
Add node 3: an HTTP Request node named "Get categories", connected after "Config".
- Method GET, URL: ={{ $('Config').first().json.base_url }}/api/v1/categories
- Authentication: Generic Credential Type → Generic Auth Type: Bearer Auth → "Board game batch key"
- Settings: Execute Once ON.
```
**Check:** one item with `feels`, `themes`, `mechanics` arrays. A `503` means the key isn't set on the server; a `401` means the credential value is wrong.

### Prompt 4 · Read rows

```
Add node 4: a Google Sheets node named "Read rows", connected after "Get categories".
- Credential: "Google Sheets account"
- Resource Sheet Within Document, Operation Get Row(s)
- Document: By ID ={{ $('Config').first().json.sheet_id }}
- Sheet: By Name ={{ $('Config').first().json.sheet_name }}
- No filters (return all rows).
- Settings: Execute Once ON.
Each output item must keep n8n's row_number field.
```
**Check:** one item per sheet row with `row_number`, `Timestamp`, `Email address`, `桌游 (请填写你的答案）`, `Status`.

### Prompt 5 · Split into games

```
Add node 5: a Code node named "Split into games", connected after "Read rows".
Mode: Run Once for All Items. Language JavaScript. Use exactly this code:

const cfg = $('Config').first().json;
const MAX = Number(cfg.max_games_per_run) || 60;
const norm = (s) => s.toLowerCase().replace(/[\p{P}\p{S}\s]/gu, '');
const hasChar = (s) => /[\p{L}\p{N}]/u.test(s);
const out = [];
let count = 0;
for (const item of $input.all()) {
  const row = item.json;
  const keys = Object.keys(row);
  const emailKey = keys.includes(cfg.email_column) ? cfg.email_column : keys.find((k) => /email|邮件/i.test(k));
  const gamesKey = keys.includes(cfg.games_column) ? cfg.games_column : keys.find((k) => k.startsWith('桌游'));
  if (String(row[cfg.status_column] ?? '').trim() !== '') continue;          // already handled
  const email = String(row[emailKey] ?? '').trim();
  const cell = String(row[gamesKey] ?? '');
  if (email === '' && cell.trim() === '') continue;                         // blank row
  if (!/^[^@\s]+@[^@\s]+$/.test(email) || email.length > 254) {
    out.push({ json: { kind: 'row_status', row_number: row.row_number, status: 'invalid email' } });
    continue;
  }
  const seen = new Set();
  const names = [];
  for (let part of cell.split(/\r?\n|[,，、;；]/)) {
    part = part.trim().replace(/^(\d+\s*[.、)）]|[-•*·])\s*/u, '').trim();
    if (!part || !hasChar(part)) continue;
    part = Array.from(part).slice(0, 200).join('');
    const key = norm(part);
    if (seen.has(key)) continue;
    seen.add(key);
    names.push(part);
  }
  if (names.length === 0) {
    out.push({ json: { kind: 'row_status', row_number: row.row_number, status: 'no games found' } });
    continue;
  }
  if (count > 0 && count + names.length > MAX) break;                      // the rest waits for the next run
  for (const typed_name of names) {
    out.push({ json: { kind: 'game', row_number: row.row_number, email, typed_name } });
  }
  count += names.length;
}
return out;
```
**Check:** for the existing row you should see three items: `Citadel`, `Avalon`, `石器时代`, each with `kind: "game"`, the row's `row_number`, and the email.

### Prompt 6 · Only games

```
Add node 6: a Filter node named "Only games", connected after "Split into games".
Keep items where {{ $json.kind }} is equal to "game".
```
**Check:** same game items; any `row_status` items are gone. (They are not lost: the summary node reads them back by name.)

**Tip:** pin the output of "Only games" (pin icon) so the next stages reuse it without rereading the sheet.

---

## Stage 2 · Pre check names (no OpenAI cost)

### Prompt 7 · Build pre check batches

```
Add node 7: a Code node named "Build pre check batches", connected after "Only games".
Run Once for All Items. Code:

const byEmail = new Map();
for (const { json: g } of $input.all()) {
  const key = g.email.toLowerCase();
  if (!byEmail.has(key)) byEmail.set(key, []);
  byEmail.get(key).push(g);
}
const out = [];
for (const list of byEmail.values()) {
  for (let i = 0; i < list.length; i += 10) {
    const chunk = list.slice(i, i + 10);
    out.push({ json: {
      email: chunk[0].email,
      games: chunk.map((g) => ({ name: g.typed_name })),
      refs: chunk.map((g) => ({ row_number: g.row_number, typed_name: g.typed_name })),
    } });
  }
}
return out;
```
**Check:** one item per email (more if someone listed over 10 games), each with `games` and matching `refs`.

### Prompt 8 · Pre check dry run

```
Add node 8: an HTTP Request node named "Pre check dry run", connected after "Build pre check batches".
- Method POST, URL: ={{ $('Config').first().json.base_url }}/api/v1/games/batch
- Authentication: Generic Credential Type → Bearer Auth → "Board game batch key"
- Send Body: JSON, Specify Body: Using JSON
  ={{ JSON.stringify({ email: $json.email, dry_run: true, games: $json.games }) }}
- Options: Timeout 60000. Batching: 1 item per batch.
It must output exactly one item per input item, in the same order.
```
**Check:** each item has `"dry_run": true`, `member`, `summary`, and `results` with one entry per game.

### Prompt 9 · Mark pre check

```
Add node 9: a Code node named "Mark pre check", connected after "Pre check dry run".
Run Once for All Items. Code:

const batches = $('Build pre check batches').all();
const answers = $input.all();
const out = [];
batches.forEach((b, i) => {
  const results = answers[i]?.json?.results ?? [];
  b.json.refs.forEach((ref, j) => {
    const status = results[j]?.status ?? 'unknown';
    out.push({ json: {
      ...ref,
      email: b.json.email,
      precheck_status: status,
      skip_ai: status === 'owned_existing' || status === 'exists',
    } });
  });
});
return out;
```
**Check:** one item per game. Games already on your site show `skip_ai: true`.

---

## Stage 3 · AI details (top branch)

### Prompt 10 · Needs AI

```
Add node 10: a Filter node named "Needs AI", connected after "Mark pre check".
Keep items where {{ $json.skip_ai }} is false (boolean).
Place it ABOVE the row where the bottom branch will go: later I will connect a second node to
"Mark pre check" below this one, and this top branch must run first.
```
**Check:** only the games that are new to your site.

### Prompt 11 · Write game details

```
Add node 11: an OpenAI node named "Write game details", connected after "Needs AI".
Resource Text, Operation Message a Model. Credential "OpenAI account".
Model: ={{ $('Config').first().json.chat_model }}. Turn on JSON output (Output Content as JSON).
Messages:

System message:
You fill in facts about a real, published board game for a community game shelf.
The member typed the name below; it may be English or Chinese, and may have a typo.
Answer with JSON only, exactly this shape:
{"known": true or false, "name": "official English name", "name_zh": "common Simplified Chinese name or empty string",
 "description": "1 to 3 plain English sentences, under 500 characters, no marketing words",
 "description_zh": "the same in Simplified Chinese",
 "players_min": number or null, "players_max": number or null,
 "play_time_min": minutes or null, "play_time_max": minutes or null,
 "feels": [up to 2 slugs], "themes": [up to 2 slugs], "mechanics": [up to 3 slugs],
 "cover_tint": "#rrggbb, your best guess at the main colour of the game's real box cover"}
Set "known" to false if you are not sure this board game exists; then keep "name" as the typed
name and leave every other field empty or null. Never invent a game.
Pick slugs ONLY from these lists, never invent one:
feels: {{ $('Get categories').first().json.feels.map(f => f.slug + ' (' + f.name_en + ')').join(', ') }}
themes: {{ $('Get categories').first().json.themes.map(t => t.slug + ' (' + t.name_en + ')').join(', ') }}
mechanics: {{ $('Get categories').first().json.mechanics.map(m => m.slug + ' (' + m.name_en + ': ' + (m.description_en || '') + ')').join('; ') }}

User message:
Typed name: {{ $json.typed_name }}

Do not include the email anywhere in the messages.
```
**Check:** one answer per new game, holding the JSON. Note where this node version puts it (for example `message.content`); prompt 12 handles the common places.

### Prompt 12 · Clean details

```
Add node 12: a Code node named "Clean details", connected after "Write game details".
Mode: Run Once for Each Item. Code:

const src = $('Needs AI').item.json;
const cats = $('Get categories').first().json;
let ai = {};
try {
  const raw = $json.message?.content ?? $json.output ?? $json.text ?? $json.content ?? $json;
  ai = typeof raw === 'string' ? JSON.parse(raw) : raw;
} catch (e) { ai = { known: false }; }
const hasChar = (s) => /[\p{L}\p{N}]/u.test(s);
const text = (v, max) => (typeof v === 'string' && v.trim() ? Array.from(v.trim()).slice(0, max).join('') : null);
const whole = (v, max) => (Number.isInteger(v) && v >= 1 && v <= max ? v : null);
const pair = (a, b) => (a !== null && b !== null && a > b ? [b, a] : [a, b]);
const known = ai.known === true;
const game = {};
const name = text(ai.name, 200);
game.name = known && name && hasChar(name) ? name : src.typed_name;
if (known) {
  const zh = text(ai.name_zh, 200);
  if (zh && hasChar(zh)) game.name_zh = zh;
  game.description = text(ai.description, 4000);
  game.description_zh = text(ai.description_zh, 4000);
  [game.players_min, game.players_max] = pair(whole(ai.players_min, 99), whole(ai.players_max, 99));
  [game.play_time_min, game.play_time_max] = pair(whole(ai.play_time_min, 1440), whole(ai.play_time_max, 1440));
  for (const k of ['feels', 'themes', 'mechanics']) {
    const ok = new Set(cats[k].map((c) => c.slug));
    const list = Array.isArray(ai[k]) ? ai[k] : [];
    game[k] = [...new Set(list.map((s) => String(s).trim().toLowerCase()).filter((s) => ok.has(s)))].slice(0, 30);
  }
  if (typeof ai.cover_tint === 'string' && /^#[0-9a-f]{6}$/i.test(ai.cover_tint.trim())) {
    game.cover_tint = ai.cover_tint.trim().toLowerCase();
  }
}
for (const k of Object.keys(game)) if (game[k] === null) delete game[k];
return { json: {
  row_number: src.row_number, email: src.email, typed_name: src.typed_name, known,
  note: known ? null : 'AI did not recognise this game',
  game,
} };
```
**Check:** each item has a clean `game` object (no nulls, numbers in range, only real slugs). A nonsense name shows `known: false` with only `name`.

---

## Stage 4 · Check details against the backend (top branch)

### Prompt 13 · Build detail batches

```
Add node 13: a Code node named "Build detail batches", connected after "Clean details".
Run Once for All Items. Same grouping as "Build pre check batches", but each game is the cleaned
game object (no cover). Code:

const byEmail = new Map();
for (const { json: c } of $input.all()) {
  const key = c.email.toLowerCase();
  if (!byEmail.has(key)) byEmail.set(key, []);
  byEmail.get(key).push(c);
}
const out = [];
for (const list of byEmail.values()) {
  for (let i = 0; i < list.length; i += 10) {
    const chunk = list.slice(i, i + 10);
    out.push({ json: {
      email: chunk[0].email,
      games: chunk.map((c) => c.game),
      refs: chunk.map((c) => ({ row_number: c.row_number, typed_name: c.typed_name })),
    } });
  }
}
return out;
```
**Check:** batches of at most 10 full game objects.

### Prompt 14 · Detail dry run

```
Add node 14: an HTTP Request node named "Detail dry run", connected after "Build detail batches".
Exactly the same settings as "Pre check dry run" (POST, same URL, same credential, JSON body
={{ JSON.stringify({ email: $json.email, dry_run: true, games: $json.games }) }},
timeout 60000, 1 item per batch).
```
**Check:** one answer per batch. Games the AI renamed to a saved title (for example `石器时代` → `Stone Age`) now show `owned_existing` or `exists`.

### Prompt 15 · Apply detail check

```
Add node 15: a Code node named "Apply detail check", connected after "Detail dry run".
Run Once for All Items. Code:

const batches = $('Build detail batches').all();
const answers = $input.all();
const clean = new Map($('Clean details').all().map(({ json: c }) => [c.row_number + '|' + c.typed_name, c]));
const out = [];
batches.forEach((b, i) => {
  const results = answers[i]?.json?.results ?? [];
  b.json.refs.forEach((ref, j) => {
    const c = clean.get(ref.row_number + '|' + ref.typed_name);
    const r = results[j] ?? {};
    const game = { ...c.game };
    let keep = true;
    let note = c.note;
    if (r.status === 'failed') {
      if (r.error === 'name_zh_taken') delete game.name_zh;
      else if (r.error === 'invalid_fields') {
        const fields = r.fields ?? {};
        if ('name' in fields) { keep = false; note = 'rejected: ' + fields.name; }
        else for (const k of Object.keys(fields)) delete game[k];
      } else { keep = false; note = 'rejected: ' + r.error; }
    }
    out.push({ json: {
      row_number: ref.row_number, email: c.email, typed_name: ref.typed_name, game, keep, note,
      detail_status: r.status ?? 'unknown',
      needs_cover: keep && r.status === 'created' && c.known,
    } });
  });
});
return out;
```
**Check:** one item per AI game, with `keep`, `needs_cover` (true only for really new, recognised games), and any `note`. The top branch ends here for now.

---

## Stage 5 · Collect, check, send (bottom branch)

### Prompt 16 · Build final batches

```
Add node 16: a Code node named "Build final batches", connected as a SECOND output of
"Mark pre check" (not after "Apply detail check"). Place it BELOW the "Needs AI" branch so it runs
after the top branch. Run Once for All Items. Code:

const key = (r, t) => r + '|' + t;
let ai = [];
try { ai = $('Apply detail check').all().map((i) => i.json); } catch (e) {}       // top branch may not have run
const covers = new Map();
try { for (const { json: c } of $('Check cover').all()) covers.set(key(c.row_number, c.typed_name), c); } catch (e) {}
const games = [];
for (const { json: p } of $('Mark pre check').all()) {
  if (p.skip_ai) games.push({ email: p.email, ref: { row_number: p.row_number, typed_name: p.typed_name, note: null }, body: { name: p.typed_name } });
}
for (const a of ai) {
  if (!a.keep) continue;                                     // reported by the summary
  const ref = { row_number: a.row_number, typed_name: a.typed_name, note: a.note };
  const body = { ...a.game };
  const c = covers.get(key(a.row_number, a.typed_name));
  if (c?.cover_base64) body.cover_base64 = c.cover_base64;
  else if (c?.cover_note) ref.note = c.cover_note;
  if (c?.bgg_id) body.bgg_id = c.bgg_id;                     // links the new game to BGG
  games.push({ email: a.email, ref, body });
}
const byEmail = new Map();
for (const g of games) {
  const k = g.email.toLowerCase();
  if (!byEmail.has(k)) byEmail.set(k, []);
  byEmail.get(k).push(g);
}
const out = [];
for (const list of byEmail.values()) {
  for (let i = 0; i < list.length; i += 10) {
    const chunk = list.slice(i, i + 10);
    out.push({ json: { email: chunk[0].email, games: chunk.map((g) => g.body), refs: chunk.map((g) => g.ref) } });
  }
}
return out;
```
**Check:** batches holding both the name only games (already saved) and the full AI games. The node "Check cover" doesn't exist yet; the code skips it on purpose.

### Prompt 17 · Final dry run

```
Add node 17: an HTTP Request node named "Final dry run", connected after "Build final batches".
Same settings as "Pre check dry run" (dry_run: true).
```
**Check:** every game answers `created`, `owned_existing`, or `exists`. A rare `failed` is handled next.

### Prompt 18 · Send-ready batches

```
Add node 18: a Code node named "Send-ready batches", connected after "Final dry run".
Run Once for All Items. It applies the last fixes and keeps the batches in the same shape. Code:

const batches = $('Build final batches').all();
const answers = $input.all();
return batches.map((b, i) => {
  const results = answers[i]?.json?.results ?? [];
  const refs = b.json.refs.map((r) => ({ ...r }));
  const games = b.json.games.map((g, j) => {
    const r = results[j] ?? {};
    const fixed = { ...g };
    if (r.status === 'failed' && r.error === 'cover_invalid' && fixed.cover_base64) {
      delete fixed.cover_base64;
      refs[j].note = 'no cover: rejected';
    }
    if (r.status === 'failed' && r.error === 'name_zh_taken') delete fixed.name_zh;
    return fixed;
  });
  return { json: { email: b.json.email, games, refs } };
});
```
**Check:** same batches as "Build final batches", with any bad cover or taken Chinese name removed.

### Prompt 19 · Send batch

```
Add node 19: an HTTP Request node named "Send batch", connected after "Send-ready batches".
- Method POST, same URL and credential as before.
- JSON body:
  ={{ JSON.stringify({ email: $json.email, dry_run: $('Config').first().json.dry_run_only === true, games: $json.games }) }}
- Options: Timeout 60000, 1 item per batch.
- Settings: Retry On Fail ON, Max Tries 3, Wait Between Tries 5000 ms. On Error: Stop Workflow.
One output item per input item, same order.
```
**Check:** while `dry_run_only` is true, each answer says `"dry_run": true` and nothing is saved. Set it to false only after stage 6 works.

---

## Stage 6 · Write back to the sheet

### Prompt 20 · Summarise per row

```
Add node 20: a Code node named "Summarise per row", connected after "Send batch".
Run Once for All Items. Code:

const cfg = $('Config').first().json;
const when = $now.toFormat('yyyy-MM-dd HH:mm');
const prefix = cfg.dry_run_only === true ? 'would be: ' : '';
const rows = new Map();
const row = (n) => {
  if (!rows.has(n)) rows.set(n, { created: 0, owned: 0, exists: 0, failed: [], notes: [], unmatched: false });
  return rows.get(n);
};
const batches = $('Send-ready batches').all();
const answers = $input.all();
batches.forEach((b, i) => {
  const resp = answers[i]?.json ?? {};
  const results = resp.results ?? [];
  b.json.refs.forEach((ref, j) => {
    const r = row(ref.row_number);
    const x = results[j] ?? {};
    if (resp.member === 'unmatched') r.unmatched = true;
    if (x.status === 'created') r.created++;
    else if (x.status === 'owned_existing') r.owned++;
    else if (x.status === 'exists') r.exists++;
    else r.failed.push(ref.typed_name + ': ' + (x.error ?? 'no answer'));
    if (ref.note) r.notes.push(ref.typed_name + ': ' + ref.note);
  });
});
try {
  for (const { json: a } of $('Apply detail check').all()) if (!a.keep) row(a.row_number).failed.push(a.typed_name + ': ' + a.note);
} catch (e) {}
const out = [];
for (const { json: s } of $('Split into games').all()) {
  if (s.kind === 'row_status') out.push({ json: { row_number: s.row_number, [cfg.status_column]: s.status + ' · ' + when } });
}
for (const [n, r] of rows) {
  const parts = ['created ' + r.created, 'owned ' + r.owned];
  if (r.exists) parts.push('exists ' + r.exists);
  if (r.failed.length) parts.push('failed ' + r.failed.length + ' (' + r.failed.join('; ') + ')');
  if (r.unmatched) parts.push('(no account)');
  if (r.notes.length) parts.push(r.notes.join('; '));
  out.push({ json: { row_number: n, [cfg.status_column]: prefix + parts.join(' · ') + ' · ' + when } });
}
return out;
```
**Check:** one item per sheet row, for example `would be: created 2 · owned 1 · 2026-12-04 11:02`.

### Prompt 21 · Write status

```
Add node 21: a Google Sheets node named "Write status", connected after "Summarise per row".
- Credential "Google Sheets account", Operation Update Row.
- Document by ID ={{ $('Config').first().json.sheet_id }}, Sheet by name ={{ $('Config').first().json.sheet_name }}.
- Column to match on: row_number. Values to update: only the Status column, from {{ $json.Status }}.
Never write columns A to C.
```
**Check:** column D fills in for each processed row. The next run skips those rows.

**First real run:** check the `would be:` statuses, clear those `Status` cells, set `dry_run_only` to false in "Config", and run again. New games appear in your site's Review page with the "Via form" label.

---

## Stage 7 · Covers from BGG (add once stages 1 to 6 work)

These hang off "Apply detail check" on the top branch. "Build final batches" already picks up their output (the cover and the BGG id). Turn the **VPN on** before you test any of them: BGG and its image server are blocked in Malaysia. A game BGG doesn't find simply drops out here and is sent with no cover.

Your site ignores `bgg_id` until build tasks 11 to 14 of spec 0020 land (it skips unknown fields), so sending it early is harmless.

### Prompt C1 · Needs cover

```
Add a Filter node named "Needs cover", connected after "Apply detail check" (top branch).
Keep items where {{ $json.needs_cover }} is true (boolean).
```
**Check:** only new games the AI recognised.

### Prompt C2 · BGG search

```
Add an HTTP Request node named "BGG search", connected after "Needs cover".
- Method GET, URL: ={{ $('Config').first().json.bgg_base }}/search
- Send Query Parameters ON:
  - query = {{ $json.game.name }}
  - type = boardgame
- Authentication: Generic Credential Type → Generic Auth Type: Bearer Auth → "BGG token"
- Options: Response → Response Format: Text, Put Output in Field: data.
- Options: Batching: 1 item per batch, Batch Interval 2000 ms.
- Settings: Retry On Fail ON, Max Tries 5, Wait Between Tries 5000 ms.
It must output exactly one item per input item, in the same order.
```
**Check:** each item has a `data` text starting with `<?xml` and holding `<item type="boardgame" id="…">` entries. A `401` means the BGG token is wrong; a timeout usually means the VPN is off.

### Prompt C3 · Pick BGG match

```
Add a Code node named "Pick BGG match", connected after "BGG search".
Mode: Run Once for All Items. Code:

const sources = $('Needs cover').all();
const norm = (s) => s.toLowerCase().replace(/[\p{P}\p{S}\s]/gu, '');
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const out = [];
$input.all().forEach((item, i) => {
  const src = sources[i]?.json;
  if (!src) return;
  const xml = String(item.json.data ?? '');
  const want = norm(src.game.name);
  let best = null;
  for (const m of xml.matchAll(/<item type="boardgame" id="(\d+)">([\s\S]*?)<\/item>/g)) {
    const id = Number(m[1]);
    const names = [...m[2].matchAll(/<name type="(?:primary|alternate)" value="([^"]*)"/g)].map((n) => norm(decode(n[1])));
    if (!names.includes(want)) continue;                        // only an exact name match counts
    if (best === null || id < best) best = id;                  // the lowest id is usually the original game
  }
  if (best === null) return;                                    // no match: no cover, no link
  out.push({ json: { row_number: src.row_number, typed_name: src.typed_name, bgg_id: best }, pairedItem: { item: i } });
});
return out;
```
**Check:** one item per game BGG knows, with `bgg_id`. Games with no exact name match are gone (they will be sent without a cover).

### Prompt C4 · BGG details

```
Add an HTTP Request node named "BGG details", connected after "Pick BGG match".
- Method GET, URL: ={{ $('Config').first().json.bgg_base }}/thing
- Send Query Parameters ON: id = {{ $json.bgg_id }}
- Authentication: Bearer Auth → "BGG token"
- Options: Response Format Text, Put Output in Field: data. Batching 1 item per batch, Batch Interval 2000 ms.
- Settings: Retry On Fail ON, Max Tries 5, Wait Between Tries 5000 ms.
One output item per input item, same order.
```
**Check:** each `data` text holds one `<item type="boardgame" …>` with an `<image>` line.

### Prompt C5 · Pick image

```
Add a Code node named "Pick image", connected after "BGG details".
Mode: Run Once for All Items. Code:

const sources = $('Pick BGG match').all();
const out = [];
$input.all().forEach((item, i) => {
  const src = sources[i]?.json;
  if (!src) return;
  const m = String(item.json.data ?? '').match(/<image>\s*([^<\s]+)\s*<\/image>/);
  if (!m) return;                                               // BGG has no picture for this game
  out.push({ json: { ...src, image_url: m[1] }, pairedItem: { item: i } });
});
return out;
```
**Check:** each item has `row_number`, `typed_name`, `bgg_id`, and an `image_url` on `cf.geekdo-images.com`.

### Prompt C6 · Download cover

```
Add an HTTP Request node named "Download cover", connected after "Pick image".
- Method GET, URL: ={{ $json.image_url }}
- Authentication: None.
- Options: Response → Response Format: File, Put Output in Field: data.
- Options: Batching 1 item per batch, Batch Interval 1000 ms.
- Settings: Retry On Fail ON, Max Tries 3, Wait Between Tries 3000 ms.
```
**Check:** each item has a picture in the Binary tab, property `data`. Pin this output while you test the next nodes.

### Prompt C7 · Shrink cover

```
Add an Edit Image node named "Shrink cover", connected after "Download cover".
Operation Resize, Property Name data, width 600, height 600, option "Ignore Aspect Ratio" OFF.
Options: Format jpeg, Quality 75. Keep the same binary property name.
```
**Check:** the binary is now a JPEG at most 600 × 600, well under 150 KB.

### Prompt C8 · Cover to base64

```
Add an Extract From File node named "Cover to base64", connected after "Shrink cover".
Operation: Move File to Base64 String. Input Binary Field: data. Destination Output Field: cover_base64.
```
**Check:** each item has a long `cover_base64` text starting with `/9j/`.

### Prompt C9 · Check cover

```
Add a Code node named "Check cover", connected after "Cover to base64".
Mode: Run Once for Each Item. Code:

const src = $('Pick image').item.json;
const b64 = String($json.cover_base64 ?? '');
const bytes = Buffer.from(b64, 'base64');
const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
const webp = bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP';
const ok = b64 !== '' && bytes.length <= 153600 && (jpeg || webp);
return { json: {
  row_number: src.row_number, typed_name: src.typed_name, bgg_id: src.bgg_id,
  cover_base64: ok ? b64 : null,
  cover_note: ok ? null : 'no cover: ' + (bytes.length > 153600 ? 'too big' : 'not JPEG or WebP'),
} };
```
**Check:** each game has `bgg_id` and `cover_base64` (or a `cover_note` saying why not). Run the whole workflow with `dry_run_only` true and the VPN on: the final batches now carry the real box art and the BGG id, and the dry run answers `created` with no `cover_invalid`. In Review, check that each cover is the right game before approving.
