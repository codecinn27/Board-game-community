# Build the board game workflow by hand in n8n, node by node

The same workflow as [n8n-agent-prompts.md](n8n-agent-prompts.md), built by you in the n8n editor without the AI agent. Each node lists the fields in the order n8n shows them. Copy the values from the boxes.

## How n8n works here

- **Add a node:** click the **+** at the right edge of the previous node (or press **Tab**), type the node name, and pick it. n8n connects it for you.
- **Rename a node:** double click its title, or press **F2** with it selected. Use the exact names below: later Code nodes find earlier nodes by name.
- **Expression fields:** a value that starts with `{{` must go into **Expression** mode. Hover the field, click **Expression** (or type `{{` first), then paste. Plain text stays in **Fixed** mode.
- **Node settings:** each node has a **Parameters** tab and a **Settings** tab. "Execute Once", "Retry On Fail", and "On Error" live in **Settings**.
- **Test a node:** click **Test step** (or **Execute step**) inside the node. Its output appears on the right.
- **Pin output:** click the pin icon on the output panel. Later tests reuse the pinned data and don't rerun that node (no new sheet reads, no new AI costs).

## Before node 1

### Step A · Credentials

Open **Credentials** (left sidebar, or Overview → Credentials) → **Add credential**. Create these three, with these exact names:

1. **Google Sheets OAuth2 API**, named `Google Sheets account`. Click **Sign in with Google** and use the Google account that owns the sheet.
2. **OpenAI**, named `OpenAI account`. Paste your OpenAI API key.
3. **Header Auth**, named `Board game batch key`.
   - Name:
     ```
     Authorization
     ```
   - Value (replace the part after `Bearer `):
     ```
     Bearer PASTE-YOUR-BATCH_API_KEY-HERE
     ```

**Check:** all three show in the credentials list. Google Sheets says "Account connected".

### Step B · The sheet

In the Google Sheet, tab `Form responses 1`, type this into cell **D1**:

```
Status
```

**Check:** row 1 reads `Timestamp`, `Email address`, `桌游 (请填写你的答案）`, `Status`.

### Step C · A new workflow

1. **Workflows → Create workflow**, name it `Board games from sheet`.
2. Open **⋯ (top right) → Settings**, set **Execution Order** to **v1 (recommended)**, and save.

**Check:** the settings show v1. The design needs it: the top branch must finish before the bottom one starts.

---

## Stage 1 · Read the sheet

### Node 1 · Manual Trigger

1. Click **Add first step** → search **Manual** → pick **Trigger manually**.
2. Keep its name `Manual Trigger` (rename it if n8n called it "When clicking 'Execute workflow'").

**Check:** one node on the canvas.

### Node 2 · Config (Edit Fields)

1. **+** after `Manual Trigger` → search **Edit Fields (Set)** → rename to `Config`.
2. **Mode:** Manual Mapping.
3. Click **Add Field** ten times and fill each one in (name, type, value):

| Name | Type | Value |
|---|---|---|
| `base_url` | String | your site, no trailing slash, for example `https://example.com` |
| `sheet_id` | String | `1mN1daJakUskusBglveBsAbEt9uCHULpQiYpG9yh6Xq8` |
| `sheet_name` | String | `Form responses 1` |
| `email_column` | String | `Email address` |
| `games_column` | String | `桌游 (请填写你的答案）` (copy it from the box below) |
| `status_column` | String | `Status` |
| `dry_run_only` | Boolean | `true` |
| `max_games_per_run` | Number | `60` |
| `chat_model` | String | `gpt-4.1-mini` |
| `image_model` | String | `gpt-image-1` |

The games column title has a half width `(` and a full width `）`. Copy it exactly:

```
桌游 (请填写你的答案）
```

4. **Include Other Input Fields:** off.

**Check:** **Test step** → one item with the ten fields.

### Node 3 · Get categories (HTTP Request)

1. **+** after `Config` → **HTTP Request** → rename to `Get categories`.
2. **Method:** GET.
3. **URL** (Expression):
   ```
   {{ $('Config').first().json.base_url }}/api/v1/categories
   ```
4. **Authentication:** Generic Credential Type → **Generic Auth Type:** Header Auth → **Header Auth:** `Board game batch key`.
5. **Settings** tab → **Execute Once:** on.

**Check:** **Test step** → one item with `feels`, `themes`, `mechanics`. A `503` means the key isn't set on the server; a `401` means the credential value is wrong.

### Node 4 · Read rows (Google Sheets)

1. **+** after `Get categories` → **Google Sheets** → action **Get row(s) in sheet** → rename to `Read rows`.
2. **Credential:** `Google Sheets account`.
3. **Resource:** Sheet Within Document. **Operation:** Get Row(s).
4. **Document:** choose **By ID**, switch to Expression, paste:
   ```
   {{ $('Config').first().json.sheet_id }}
   ```
5. **Sheet:** choose **By Name**, switch to Expression, paste:
   ```
   {{ $('Config').first().json.sheet_name }}
   ```
6. **Filters:** none.
7. **Settings** tab → **Execute Once:** on.

**Check:** one item per sheet row, each with `row_number`, `Timestamp`, `Email address`, the games column, and `Status`.

### Node 5 · Split into games (Code)

1. **+** after `Read rows` → **Code** → rename to `Split into games`.
2. **Mode:** Run Once for All Items. **Language:** JavaScript.
3. Delete the sample code and paste:

```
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

**Check:** three items for the existing row (`Citadel`, `Avalon`, `石器时代`), each with `kind: "game"`, `row_number`, and the email.

### Node 6 · Only games (Filter)

1. **+** after `Split into games` → **Filter** → rename to `Only games`.
2. **Conditions:** left value (Expression):
   ```
   {{ $json.kind }}
   ```
   operator **String → is equal to**, right value (Fixed):
   ```
   game
   ```

**Check:** the same game items; `row_status` items are dropped here (the summary node reads them back later). Pin this node's output now.

---

## Stage 2 · Pre check names (no OpenAI cost)

### Node 7 · Build pre check batches (Code)

1. **+** after `Only games` → **Code** → rename to `Build pre check batches`.
2. **Mode:** Run Once for All Items. Paste:

```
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

**Check:** one item per email, with `games` and matching `refs`.

### Node 8 · Pre check dry run (HTTP Request)

1. **+** after `Build pre check batches` → **HTTP Request** → rename to `Pre check dry run`.
2. **Method:** POST.
3. **URL** (Expression):
   ```
   {{ $('Config').first().json.base_url }}/api/v1/games/batch
   ```
4. **Authentication:** Generic Credential Type → Header Auth → `Board game batch key`.
5. **Send Body:** on. **Body Content Type:** JSON. **Specify Body:** Using JSON. **JSON** (Expression):
   ```
   {{ JSON.stringify({ email: $json.email, dry_run: true, games: $json.games }) }}
   ```
6. **Options → Add option → Timeout:** `60000`.
7. **Options → Add option → Batching:** Items per Batch `1`, Batch Interval `0`.

**Check:** each item has `"dry_run": true`, `member`, `summary`, and one `results` entry per game.

### Node 9 · Mark pre check (Code)

1. **+** after `Pre check dry run` → **Code** → rename to `Mark pre check`.
2. **Mode:** Run Once for All Items. Paste:

```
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

### Node 10 · Needs AI (Filter)

1. **+** after `Mark pre check` → **Filter** → rename to `Needs AI`.
2. **Conditions:** left value (Expression):
   ```
   {{ $json.skip_ai }}
   ```
   operator **Boolean → is false**.
3. Drag this node up so it sits **higher** than where node 16 will go. Its branch must run first.

**Check:** only the games that are new to your site.

### Node 11 · Write game details (OpenAI)

1. **+** after `Needs AI` → **OpenAI** → action **Message a model** → rename to `Write game details`.
2. **Credential:** `OpenAI account`. **Resource:** Text. **Operation:** Message a Model.
3. **Model:** choose **By ID** (or Expression) and paste:
   ```
   {{ $('Config').first().json.chat_model }}
   ```
4. **Messages → Add Message**, **Role: System**, **Text** (Expression):

```
You fill in facts about a real, published board game for a community game shelf.
The member typed the name below; it may be English or Chinese, and may have a typo.
Answer with JSON only, exactly this shape:
{"known": true or false, "name": "official English name", "name_zh": "common Simplified Chinese name or empty string",
 "description": "1 to 3 plain English sentences, under 500 characters, no marketing words",
 "description_zh": "the same in Simplified Chinese",
 "players_min": number or null, "players_max": number or null,
 "play_time_min": minutes or null, "play_time_max": minutes or null,
 "feels": [up to 2 slugs], "themes": [up to 2 slugs], "mechanics": [up to 3 slugs],
 "cover_prompt": "one sentence describing an ORIGINAL illustration in the spirit of this game: setting, mood, main objects, colours",
 "cover_tint": "#rrggbb, the main colour of that illustration"}
Set "known" to false if you are not sure this board game exists; then keep "name" as the typed
name and leave every other field empty or null. Never invent a game.
Pick slugs ONLY from these lists, never invent one:
feels: {{ $('Get categories').first().json.feels.map(f => f.slug + ' (' + f.name_en + ')').join(', ') }}
themes: {{ $('Get categories').first().json.themes.map(t => t.slug + ' (' + t.name_en + ')').join(', ') }}
mechanics: {{ $('Get categories').first().json.mechanics.map(m => m.slug + ' (' + m.name_en + ': ' + (m.description_en || '') + ')').join('; ') }}
```

5. **Add Message**, **Role: User**, **Text** (Expression):
   ```
   Typed name: {{ $json.typed_name }}
   ```
6. **Output Content as JSON** (or **Options → Response Format: JSON**): on.

**Check:** one answer per new game, with the JSON inside (often under `message.content`). The email appears nowhere in the messages.

### Node 12 · Clean details (Code)

1. **+** after `Write game details` → **Code** → rename to `Clean details`.
2. **Mode:** Run Once for **Each** Item. Paste:

```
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
  cover_prompt: known ? text(ai.cover_prompt, 400) : null,
  note: known ? null : 'AI did not recognise this game',
  game,
} };
```

**Check:** each item has a clean `game` object. A nonsense name shows `known: false` and only `name`. Pin `Write game details` once it looks right, so you stop paying for repeat calls.

---

## Stage 4 · Check details against the backend (top branch)

### Node 13 · Build detail batches (Code)

1. **+** after `Clean details` → **Code** → rename to `Build detail batches`.
2. **Mode:** Run Once for All Items. Paste:

```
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

### Node 14 · Detail dry run (HTTP Request)

The quickest way: select `Pre check dry run`, press **Ctrl+C**, click empty canvas, press **Ctrl+V**. Rename the copy to `Detail dry run` and connect `Build detail batches` → `Detail dry run`. Otherwise, repeat node 8's settings exactly.

**Check:** one answer per batch. Games the AI renamed to a saved title (for example `石器时代` → `Stone Age`) now show `owned_existing` or `exists`.

### Node 15 · Apply detail check (Code)

1. **+** after `Detail dry run` → **Code** → rename to `Apply detail check`.
2. **Mode:** Run Once for All Items. Paste:

```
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
      needs_cover: keep && r.status === 'created' && c.known && !!c.cover_prompt,
      cover_prompt: c.cover_prompt,
    } });
  });
});
return out;
```

**Check:** one item per AI game, with `keep`, `needs_cover`, and any `note`. The top branch ends here for now.

---

## Stage 5 · Collect, check, send (bottom branch)

### Node 16 · Build final batches (Code)

1. Drag a **second** line from the output dot of `Mark pre check` to an empty spot **below** the `Needs AI` branch, and pick **Code**. Rename it to `Build final batches`. (`Mark pre check` now has two lines going out: `Needs AI` on top, this one below.)
2. **Mode:** Run Once for All Items. Paste:

```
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

**Check:** run the **whole workflow** (Execute workflow), not just this node, so the top branch has run first. You get batches holding the already saved games (name only) and the full AI games.

### Node 17 · Final dry run (HTTP Request)

Copy and paste `Pre check dry run` again, rename it to `Final dry run`, and connect `Build final batches` → `Final dry run`.

**Check:** every game answers `created`, `owned_existing`, or `exists`.

### Node 18 · Send-ready batches (Code)

1. **+** after `Final dry run` → **Code** → rename to `Send-ready batches`.
2. **Mode:** Run Once for All Items. Paste:

```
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

**Check:** the same batches, with any bad cover or taken Chinese name removed.

### Node 19 · Send batch (HTTP Request)

1. Copy and paste `Pre check dry run` once more, rename it to `Send batch`, and connect `Send-ready batches` → `Send batch`.
2. Replace its **JSON** body (Expression) with this, so it obeys `dry_run_only`:
   ```
   {{ JSON.stringify({ email: $json.email, dry_run: $('Config').first().json.dry_run_only === true, games: $json.games }) }}
   ```
3. **Settings** tab → **Retry On Fail:** on, **Max Tries:** `3`, **Wait Between Tries (ms):** `5000`. **On Error:** Stop Workflow.

**Check:** while `dry_run_only` is true, every answer says `"dry_run": true` and nothing is saved.

---

## Stage 6 · Write back to the sheet

### Node 20 · Summarise per row (Code)

1. **+** after `Send batch` → **Code** → rename to `Summarise per row`.
2. **Mode:** Run Once for All Items. Paste:

```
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

### Node 21 · Write status (Google Sheets)

1. **+** after `Summarise per row` → **Google Sheets** → action **Update row in sheet** → rename to `Write status`.
2. **Credential:** `Google Sheets account`. **Resource:** Sheet Within Document. **Operation:** Update Row.
3. **Document:** By ID (Expression), and **Sheet:** By Name (Expression), the same two values as node 4:
   ```
   {{ $('Config').first().json.sheet_id }}
   ```
   ```
   {{ $('Config').first().json.sheet_name }}
   ```
4. **Mapping Column Mode:** Map Each Column Manually.
5. **Column to match on:** `row_number`.
6. **row_number (using to match)** (Expression):
   ```
   {{ $json.row_number }}
   ```
7. **Status** (Expression). Leave every other column empty:
   ```
   {{ $json.Status }}
   ```

**Check:** column D fills in for each processed row, and the next run skips those rows.

**First real run:** read the `would be:` statuses, clear those `Status` cells, set `dry_run_only` to false in `Config`, and run again. New games appear in your site's Review page with the "Via form" label.

---

## Stage 7 · Covers (add once stages 1 to 6 work)

These hang off `Apply detail check` on the top branch. `Build final batches` already picks up their output.

### Node C1 · Needs cover (Filter)

1. **+** after `Apply detail check` → **Filter** → rename to `Needs cover`.
2. **Conditions:** left value (Expression):
   ```
   {{ $json.needs_cover }}
   ```
   operator **Boolean → is true**.

**Check:** only new, recognised games.

### Node C2 · Make cover (OpenAI)

1. **+** after `Needs cover` → **OpenAI** → action **Generate an image** → rename to `Make cover`.
2. **Credential:** `OpenAI account`. **Resource:** Image. **Operation:** Generate an Image.
3. **Model** (Expression):
   ```
   {{ $('Config').first().json.image_model }}
   ```
4. **Prompt** (Expression):
   ```
   {{ 'Square illustration for a board game shelf tile. ' + $json.cover_prompt + ' Original artwork. No text, no letters, no logos, no copies of real box art.' }}
   ```
5. **Options:** Resolution / Size `1024x1024`, Quality `low`. **Respond with Image URL(s):** off (you need the image as binary).

**Check:** one image per game in the **Binary** tab of the output. Each image costs money, so pin this output while you test C3 to C5.

### Node C3 · Shrink cover (Edit Image)

1. **+** after `Make cover` → **Edit Image** → rename to `Shrink cover`.
2. **Operation:** Resize. **Property Name:** `data` (the binary field from C2). **Width:** `600`. **Height:** `600`. **Resize Option:** keep the aspect ratio (do not pick "Ignore Aspect Ratio").
3. **Options → Add option → Format:** `jpeg`. **Options → Add option → Quality:** `75`.

**Check:** the binary is now a JPEG about 600 × 600 pixels, well under 150 KB.

### Node C4 · Cover to base64 (Extract From File)

1. **+** after `Shrink cover` → **Extract From File** → rename to `Cover to base64`.
2. **Operation:** Move File to Base64 String. **Input Binary Field:** `data`. **Destination Output Field:**
   ```
   cover_base64
   ```

**Check:** each item has a long `cover_base64` text starting with `/9j/`.

### Node C5 · Check cover (Code)

1. **+** after `Cover to base64` → **Code** → rename to `Check cover`.
2. **Mode:** Run Once for **Each** Item. Paste:

```
const src = $('Needs cover').item.json;
const b64 = String($json.cover_base64 ?? '');
const bytes = Buffer.from(b64, 'base64');
const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
const webp = bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP';
const ok = b64 !== '' && bytes.length <= 153600 && (jpeg || webp);
return { json: {
  row_number: src.row_number, typed_name: src.typed_name,
  cover_base64: ok ? b64 : null,
  cover_note: ok ? null : 'no cover: ' + (bytes.length > 153600 ? 'too big' : 'not JPEG or WebP'),
} };
```

**Check:** `cover_base64` is filled for each game, or a `cover_note` says why not. Run the whole workflow with `dry_run_only` true: the final batches now carry covers, and the dry run answers `created` with no `cover_invalid`.
