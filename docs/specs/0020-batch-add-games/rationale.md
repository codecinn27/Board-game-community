# 0020. Batch add games: rationale

## Context

> ⚠️ Premise note (updated 2026-12-05): covers were first planned as AI made pictures. They now come from the real box art on BoardGameGeek, found by name, so the risk moved from "made up art" to "the wrong game matched". The Review step and the "Via form" label still carry that check.

Today a member adds games one at a time on `/games/new` (spec 0013), with the browser shrinking the cover and picking its tint. Members with large collections won't do that game by game. You want them to list names in a Google Form, and have n8n with an AI agent fill in the details and make covers, then push everything into the app.

The forces:
- **No user session.** n8n is a server, not a signed in member. Writes can't rely on `auth.uid()` or members' RLS, so the rules the database enforced for members must hold another way.
- **Identity comes from the form.** The only thing tying a submission to a member is the Google Form's collected email. Some submitters won't have an account yet.
- **Body size.** Vercel caps a request body at 4.5 MB, so covers sent inline limit the batch size.
- **Ease of setup in n8n.** You configure the flow by hand. Fewer custom nodes means fewer ways to break it.
- **Trust.** AI output is unreviewed by nature, and spec 0013 already makes every new game wait for admin review.
- **Future reuse.** A website batch add will come later, and should not need a second copy of the rules.
- **Retries.** n8n retries failed HTTP calls, so a repeat must not create copies.

## Options considered

### Option 1: Route handler in this app, bearer key, one SQL function per game (chosen)

`POST /api/v1/games/batch` on Vercel checks a shared key, validates in TypeScript shared with the Add form, uploads covers, and calls a service role only `batch_add_game` per game.

**Pros**: the rules live in one place (shared validators plus one SQL function); it sits in the same deploy, logs, and tests as the app; n8n needs one HTTP Request node; it's reusable for the website later.
**Cons**: the service role skips RLS, so the function must enforce everything; one shared key.

### Option 2: Supabase Edge Function

The same API as a Deno function on Supabase.

**Pros**: it sits next to the database and Storage; there's no Vercel body limit (Supabase has its own).
**Cons**: it's a second runtime and deploy path the project doesn't use yet; it can't share the TypeScript validators or the cache tag, so the Next cache would need a call back into the app to clear.

### Option 3: n8n writes straight to Supabase

n8n uses the Supabase node or REST with the secret key to insert rows and upload files.

**Pros**: no new app code.
**Cons**: every rule (name checks, the unique name, owners, categories, review state, cover cleanup) gets rebuilt inside n8n nodes; the secret key, which can do anything, lives in n8n; the app's cache is never cleared.

### Option 4: All or nothing batch in one transaction

The same as Option 1, but the whole batch is one transaction.

**Pros**: simple to reason about.
**Cons**: one odd AI image blocks every game; covers are already in Storage, which a database rollback can't undo. You chose per game results.

## Rationale

Option 1 wins on the forces that matter most here. With no session, the rules have to live somewhere trusted, and a single SQL function next to the existing `add_game` keeps them in one place, testable with pgTAP. Sharing `validateNewGame` and `coverKind` means a batch game passes exactly the checks a hand added game does. Keeping it in the Next app is what lets the batch clear the games cache, which the Edge Function and direct write options can't do without extra plumbing. Option 3 also puts the all powerful secret key into n8n, while Option 1 gives n8n only a narrow key that can do one thing.

Per game transactions (not Option 4) follow from the inputs: AI images fail in small, independent ways, and Storage uploads can't be rolled back by Postgres anyway. Because names are unique, a retried batch converges on the same state, so per game processing is also what makes retries safe.

## Cover source and BGG credit (2026-12-05)

Options for where the cover picture comes from:

- **AI image model (first plan).** Always produces a picture, but it is made up art that can look nothing like the box, and every picture costs money.
- **BGG XML API with a VPN (chosen).** Real box art for nearly every game, free for non commercial use with a "Powered by BGG" credit, and the same route spec 0018 already uses. Needs a hand approved BGG app, a token, and the VPN while n8n runs.
- **Scraping BGG or shop sites.** Forbidden by their terms, and breaks whenever a page changes.
- **Wikipedia's API.** Free and not blocked in Malaysia, but has pictures for famous games only.

The API stays the same shape because n8n does the fetching and shrinking; the app only receives bytes and, new, the BGG id. Storing that id in the existing `source_*` columns ties batch games into spec 0018's link, so the Top 200 page can show them as Owned, and the batch can match by BGG id before name.

For the credit you chose the game sheet of BGG linked games over a quiet line on the shelf and home pages or a new site footer. It is the most precise, and it costs no new column. Its one gap, a BGG cover filled into an older unlinked game, is closed by linking that game in the same fill (AC-7), so every BGG cover the batch stores is credited.

Two engineer choices are worth naming. Shrinking in n8n keeps the server free of an image library, at the cost of a fiddlier n8n flow and an optional tint. Saving games for unmatched emails keeps submissions from people who haven't registered yet, which is why the email is kept in an admin only table instead of being dropped.
