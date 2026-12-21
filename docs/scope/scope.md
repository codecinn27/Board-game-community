# Scope: Community Board Game Shelf

A shared, public board game shelf for your local community: it shows every game the group owns and who owns it, so nobody buys a duplicate. Members register to add their games, fill in a standard rating form, comment, keep a top 5, and grow a wishlist of games still to conquer. Mobile first, desktop second, in English and Chinese.

**Build approach:** Tracer Bullet (prove one real thread through every layer first, then thicken it one strand at a time). After the foundations, the front end comes first: home, shelf, and game sheet are built on hardcoded dummy data until the design is right (Slice 1), and only then wired to the database (Slice 2 onward).
**Workflow:** Prototype (after `/develop`: nothing more, the engineer does the  self check). The project default level of rigor. `/architect` is the recommended first stop for a feature with a real decision, but skippable when you already know the build. Any feature can carry its own tag (e.g. `· GA`) to do more or less.

_These are recommendations to keep your build orderly, not requirements. Skip anything that does not fit: if you already know how to build a feature, use `/develop` and skip `/architect`. You decide when a feature is `done`._

## At a glance

| # | Feature | Phase | Status |
|---|---------|-------|--------|
| 1 | Stack & architecture | Foundation | done |
| 2 | Coding standards & tooling | Foundation | done |
| 3 | Data model | Foundation | done |
| 4 | Design system & mobile first UI | Foundation | done |
| 5 | Two languages (English + Chinese) | Foundation | done |
| 15 | Home page | Slice 1 (frontend, dummy data) | done |
| 8 | Community shelf | Slice 1 (frontend, dummy data) | done |
| 9 | Game detail sheet | Slice 1 (frontend, dummy data) | done |
| 22 | Shelf: By owner view | Next (frontend, dummy data) | done |
| 21 | Live data for home, shelf, and game sheet | Slice 2 | done |
| 6 | Member accounts | Slice 2 | done |
| 23 | Welcome email | Slice 2 | done |
| 7 | Add a game I own | Slice 2 | done |
| 24 | Google sign in | Next: Easier sign in | done |
| 26 | Super admin: invite code and admin roles | Next: Community control | done |
| 27 | Add button on the shelf | Next: Tidier navigation | done |
| 28 | BGG Top 1000 | Next: Discover top games | in-progress |
| 29 | User location | Next: Who is nearby | in-progress |
| 30 | Batch add games (n8n API) | Next: Add many at once | in-progress |
| 32 | Batch update games (Postman API) | Next: Fix many at once | in-progress |
| 31 | Report an issue | Next: Hear from members | done |
| 10 | Online game lookup | Slice 3 | planned |
| 11 | Paste a link to auto fill | Slice 3 | planned |
| 12 | Rating form | Slice 4 | planned |
| 13 | Comments | Slice 4 | planned |
| 14 | Search & filters | Slice 5 | in-progress |
| 16 | Top 5 favorites | Slice 6 | planned |
| 17 | Member profile page | Slice 6 | planned |
| 18 | Wishlist (games to conquer) | Slice 7 | planned |
| 19 | Admin tools | Slice 8 | in-progress |
| 20 | SEO & share previews | Slice 9 | planned |
| 25 | Move images to a bigger image host | Parked (waits for a trigger) | planned |

Feature numbers are fixed IDs (specs and `docs/design.md` refer to them), so the table is in build order, not number order.

## Foundations

### 1. Stack & architecture · done
Decide the stack and scaffold a runnable project so every later slice builds on real structure.
**Done when:** the stack is recorded in a spec (it must support search engine friendly public pages, two languages, and fetching game data from outside sites), and the empty scaffold boots locally and passes build.
- [x] Decide the stack (spec): `/architect stack & architecture`
- [x] Scaffold from the decision: `/develop stack & architecture`
- [x] Verify it: `/check verify stack & architecture`
- [x] Test it: `/test stack & architecture`
Spec [0001](../specs/0001-stack-architecture/index.md) · code in `src/`

### 2. Coding standards & tooling · done
Capture conventions, then install lint, format, and pre commit checks from the real scaffolded project.
**Done when:** root `AGENTS.md` reflects the real stack, and lint, format, and pre commit run clean.
- [x] Decide the standard (spec): `/architect coding standards & tooling`
- [x] Install it and fix existing code: `/develop coding standards & tooling`
- [x] Refresh root `AGENTS.md` with the real commands and tooling: `/audit`
- [x] Verify it: `/check verify coding standards & tooling`
- [x] Test it: `/test coding standards & tooling`
Spec [0003](../specs/0003-coding-standards-tooling.md) · code in repo root configs, `.husky/`, `.github/`

### 3. Data model · done
Core entities every feature builds on: members and roles, games (with where their data came from), who owns which game, rating form entries, comments, top 5 picks, wishlist entries.
**Done when:** the model supports every later slice (ratings, comments, top 5, wishlist, admin) without a breaking migration, and one game can have many owners without being stored twice.
- [x] Design it (spec): `/architect data model`
- [x] Build it: `/develop data model`
  - [x] Foundation thread: local Supabase, first migration, typed read, and its policy tests (AC-1, 2, 4, 5, 6, 7, 11, 12)
  - [x] Ratings, comments, and game stats (AC-3 done; AC-14 finishes with `wishlist_count` in the next milestone)
  - [x] Top 5 and wishlist (AC-8, 9, and AC-14 now complete with `wishlist_count`)
  - [x] Admin tools data, log, buckets, and account deletion (AC-6, 10, 12, 13; pgTAP file 04 passes)
  - [x] Seed data and merge readiness check (AC-13, 15; `seed.sql` loads and pgTAP file 05 passes)
- [x] Verify it: `/check verify data model`
- [x] Test it: `/test data model`
Spec [0002](../specs/0002-data-model/index.md) · code in `supabase/` and `src/lib/supabase/`

### 4. Design system & mobile first UI · done
Visual language, layout primitives, and the app shell, designed for a phone screen first and stretched to desktop second. The game card, score input, form fields, and state blocks are specified here and built by the features that first use them (8, 12, 6 or 7).
**Done when:** `docs/design.md` covers type, color, spacing, and the rules for every base component; the app shell works one handed on a phone and scales up cleanly on desktop.
- [x] Design it (spec): `/architect design system & mobile first UI`
- [x] Build it: `/develop design system & mobile first UI`
  - [x] Thin thread: next-intl without routing, translated header shell on `/`, metadata (AC-8, part of AC-5, 6)
  - [x] Tokens, pure CSS dark mode, font stack, and the contrast test (AC-2, 3, 4)
  - [x] Navigation: nav config, bottom tab bar, desktop links, tap targets and focus (AC-5, 6, 7, 9)
  - [x] `/design` preview, `docs/design.md`, and the Playwright check (AC-1, 10, 11)
  - [x] Cover Tint: `cover-tint.ts` color rules and test, `/design` preview, and the game detail sheet rules in `docs/design.md` (AC-1, AC-12, amended 2026-11-01)
- [x] Verify it: `/check verify design system & mobile first UI`
- [x] Test it: `/test design system & mobile first UI`
Spec [0004](../specs/0004-design-system-mobile-ui/index.md) · code in `src/components/app-shell/`, `src/components/design/`, `src/lib/app-shell/`, `src/lib/design/`, `src/app/globals.css`, `messages/`

### 5. Two languages (English + Chinese) · done
A language switch and a pattern for translated text, set before pages exist so every page is built bilingual from the start.
**Done when:** a visitor can switch between English and Chinese, the choice is remembered, and the UI text pattern is in place for every later page (game names and descriptions stay as fetched).
- [x] Design it (spec): `/architect two languages`
- [x] Build it: `/develop two languages`
  - [x] Thin thread: proxy, `[locale]` segment, root params, translated 404, both languages prerender (AC-1, 2, 5, 6)
  - [x] Language menu in the header and the one year cookie (AC-3, 4)
  - [x] Text pattern guards: typed keys, English fallback merge, lint rules and their tests (AC-8, 10, 12)
  - [x] hreflang per page, `LocalTime`, and the PR template (AC-7, 9, 11)
  - [x] Playwright checks for both languages at 360px and 1280px (AC-1 to 5, 7, 9)
- [x] Verify it: `/check verify two languages`
- [x] Test it: `/test two languages`
Spec [0005](../specs/0005-two-languages/index.md) · code in `src/i18n/`, `src/proxy.ts`, `src/app/[locale]/`, `src/components/app-shell/`, `src/components/time/`, `src/lib/time/`, `messages/`

## Slice 1: Frontend first (dummy data)

Build the screens a visitor sees first, on hardcoded dummy data, and keep changing them until the design feels right. No database calls in this slice. The dummy data lives in one file (for example `src/lib/games/dummy-data.ts`) and uses the row types from `database.types.ts`, so feature 21 can swap it for real queries without touching the components. Home and shelf are mocked on the [Game Detail Sheet canvas](https://claude.ai/artifact/PBVkW9skcPLVmEjDbS8Bog) first, in the Design 5 (Cover Tint) style, and built only after you approve the mockup.

### 15. Home page · done
The landing section: how many games the community owns, newest additions, top rated games, and a way into the shelf. It takes over `/`, the shelf moves to `/shelf`, and the Home tab turns on in `src/lib/app-shell/nav.ts`.
**Done when:** a visitor lands on a home page showing the game count, recent additions, and top rated games from the dummy data, each linking to its game sheet, at phone and desktop width, in both languages.
- [x] Mock it on the canvas (phone and desktop) and get your OK
- [x] Design it (spec): `/architect home page`
- [x] Build it: `/develop home page`
  - [x] Thin thread: shelf moved to `/shelf`, Home tab on, dummy data and `buildHomeData`, translated hero at `/` (AC-1, 8, 9, 11)
  - [x] Read layer and data tests, cover initial and cover tile (AC-2, 3, 5, 6, 12)
  - [x] Just added, Top rated, desktop hero and mosaic, empty states (AC-2 to 5, 7, 10)
  - [x] Browser checks, updated shell tests, static build check (AC-1 to 4, 7, 8, 10, 11)
- [x] Verify it: `/check verify home page` (skipped by choice)
- [x] Test it: `/test home page`
Spec [0006](../specs/0006-home-page.md) · code in `src/app/[locale]/`, `src/lib/games/`, `src/components/home/`, `src/lib/app-shell/`, `messages/`

### 8. Community shelf · done
The "all board games" section at `/shelf`: every game the community owns, as a mobile friendly grid of covers, with a switch between all games and games grouped by owner.
**Done when:** a visitor sees every dummy game with cover, name, owner count, and average recommendation, can switch to the By owner tab (it shows a "coming soon" note; the real view moved to feature 22), and the empty and loading states render.
- [x] Mock it on the canvas (phone and desktop) and get your OK
- [x] Design it (spec): `/architect community shelf`
- [x] Build it: `/develop community shelf`
  - [x] Part 1, thin thread: `CoverTile` moved to `src/components/games/`, read layer and `compareNames` replace the tracer, cards in the grid at `/shelf` (AC-1 to 4, 11)
  - [x] Part 1, the rest: view switch from `?view=`, loading skeleton, empty and error states, By owner placeholder, messages in both languages (AC-5 to 10)
  - [x] Part 1, checks: component tests for the states, `/design` previews, browser checks, updated home checks (AC-7 to 9)
- [x] Verify it: `/check verify community shelf`
- [x] Test it: `/test community shelf`
Spec [0007](../specs/0007-community-shelf.md) · code in `src/app/[locale]/shelf/`, `src/lib/games/`, `src/components/shelf/`, `src/components/games/`, `messages/`

### 9. Game detail sheet · done
Tap a game on the shelf or home page to open its sheet, built to Design 5 (Cover Tint): the cover on top fading into its own color, name, rating and owner chips, a stats card, the description, the list of owners, and the "I own this" dock. Already designed on the canvas (phone and desktop dialog); the color rules are built in `src/lib/design/cover-tint.ts`.
**Done when:** every dummy game opens its own tinted sheet at `/games/[id]` over the shelf (Back closes it, a direct visit shows it as a page), it shows the details and every owner, and "I own this" is visible but not wired up yet.
- [x] Design it (spec): `/architect game detail sheet`
- [x] Build it: `/develop game detail sheet`
  - [x] Thin thread: dummy data with details, `getGameDetail`, bare `/games/[id]` page, 404 and static ids (AC-1, 18, 19)
  - [x] The sheet: tinted anatomy, chips, stats, owners, disabled dock, messages in both languages (AC-4 to 7, 9, 10, 16)
  - [x] Islands and frame: description "More", Share, shadcn Dialog frames, focus and motion, loading, error, metadata (AC-8, 11 to 15, 17)
  - [x] Tests, `/design` previews, `docs/design.md` update, browser checks (AC-20)
- [ ] Verify it: `/check verify game detail sheet`
- [x] Test it: `/test game detail sheet`
Spec [0008](../specs/0008-game-detail-sheet.md) · code in `src/app/[locale]/games/`, `src/app/[locale]/@modal/`, `src/components/game-sheet/`, `src/lib/games/`, `messages/`

## Next: Shelf by owner (frontend, dummy data)

Moved out of feature 8 (Community shelf) so the shelf could be finished. It is still dummy data and still front end only, so do it before Slice 2.

### 22. Shelf: By owner view · done
The "By owner" view at `/shelf?view=owner`: one section per member who owns at least one game, members A to Z, each with a row of their games that scrolls sideways inside itself. It replaces the "coming soon" note the shelf shows today.
**Done when:** a visitor switches to By owner and sees every member with their games as a sideways strip of covers, with no sideways scroll of the page at 360px, and the loading and error states match All games.
- [x] Design it (spec): already written as part 2 of [spec 0007](../specs/0007-community-shelf.md) (AC-13 to 15, build plan tasks 10 to 12); `/architect shelf by owner view` can split it into its own spec
- [ ] Build it: `/develop shelf by owner view`
  - [x] Read layer: owner rows in `buildShelfData` (members A to Z, games A to Z, members with no games left out) and tests (AC-13)
  - [x] `OwnerShelves`: member sections with avatar and game strips; delete the placeholder and its two messages (AC-13 to 15)
  - [ ] Browser checks for By owner at both widths and both languages (AC-13, 14)
Spec [0007](../specs/0007-community-shelf.md) (part 2) · code in `src/components/shelf/`, `src/lib/games/shelf.ts`, `messages/`

## Slice 2: Real data behind the screens

Starts once you are happy with the Slice 1 design.

### 21. Live data for home, shelf, and game sheet · done
Replace the dummy data with real reads from Supabase (public read, no sign in needed). The dummy games move into `supabase/seed.sql` as local sample data so development looks the same as before, and your real games go in through `data/games.json`, which `pnpm seed:games` turns into SQL for the real project.
**Done when:** home, shelf, and the game sheet show real database rows with no visual change, the dummy data file is deleted, and the cover tint comes from `games.cover_tint`. Games with a cover image show it everywhere a cover appears.
- [x] Design it (spec): `/architect live data for home, shelf, and game sheet`
- [x] Build it: `/develop live data for home, shelf, and game sheet`
  - [x] Database: migration 5 (`cover_tint`, `game_stats` rebuild), regenerated types, local sample seed (AC-1 to 3, 12)
  - [x] Game sheet live first: cached reads, proxy 404, static ids, `pnpm build` with and without data (AC-4 to 6, 10)
  - [x] Shelf and home live, empty and error cases (AC-7 to 9, 11)
  - [x] Your data file: `data/games.json`, checks, `pnpm seed:games` and the SQL it writes (AC-13, 14)
  - [x] Delete the dummy file, fixtures, tests, browser checks, docs (AC-15, 16)
  - [x] Cover image anchor: a cover fills its frame and is anchored to the top (`object-cover object-top` in `CoverTile`), so the top of the picture, such as a title, is never cropped on the game sheet, home, or shelf. Phone keeps the same rule.
  - [ ] Cover images (built: `cover` field, upload in `pnpm seed:games`, `CoverTile` image with tint fallback, covers capped at 150 KB by the bucket limit and the seed check; left: run the seed and check it in the browser): put each game's picture in the Supabase `covers` bucket, save its path in `games.cover_path`, and show it on home, shelf, and the game sheet (the tint tile stays as the fallback when a game has no image)
Spec [0009](../specs/0009-live-data.md) · code in `src/lib/games/`, `src/lib/supabase/`, `src/components/game-sheet/`, `supabase/`, `data/`

### 6. Member accounts · done
Register, sign in, sign out. Anyone can browse without an account; only members can add games, rate, and comment. A person enters the community's shared invite code first, then registers with email and password and is signed in at once.
**Done when:** a visitor can register and sign in, signed out visitors can only view, and a simple privacy note explains what personal data is stored.
- [x] Design it (spec): `/architect member accounts`
- [x] Build it: `/develop member accounts`
  - [x] Config and session plumbing: env, `proxy.ts` session refresh, `getViewer`, `safeNext`, nav split under Suspense, tabs switched on (AC-1, 6, 8, 15)
  - [x] Sign in thread: email sign in, Turnstile, `/me` with sign out, redirect guards (AC-5, 7, 12, 13)
  - [x] Invite gate and email registration, signed in at once with no confirmation mail (AC-2, 3, 13)
  - [x] Password reset, `/me` display name and password, `/privacy`, messages in both languages, tests, docs (AC-9 to 11, 14, 15)
  - [x] Dice Galaxy art in code: sky, stars, rockets, planet, dice, cloud bank; the clay pictures, flags, and brief removed (AC-19)
  - [x] Dice Galaxy look: `--auth-*` tokens and contrast pairs, Baloo 2, `AuthScene` on sign in, forgot, and reset, heading on the sky, rounded fields with icons, password show or hide, gradient button (AC-16 to 18, 20, 21)
  - [x] Dice Galaxy checks: browser checks at 360 and 1280, `/design` block, "Auth Dice Galaxy scene" section in `docs/design.md` (AC-16 to 21)
Spec [0010](../specs/0010-member-accounts/index.md) · design [design D, Dice Galaxy](https://claude.ai/artifact/DZFyiGJt9u5mP3sL34Rfnk) · code in `src/lib/auth/`, `src/components/auth/`, `src/app/[locale]/sign-in/`, `src/app/auth/`, `src/proxy.ts`, `messages/`

### 23. Welcome email · done
After a person registers, they get a welcome email in the language they signed up in, sent through Resend from `mail@tabletop.ianhee.com`, capped at 80 a day. The same Resend account makes password reset emails work on the hosted project. One Playwright command proves register, email, and cleanup on the local stack.
**Done when:** a new member receives the welcome email in English or Chinese, sign up still works when email fails, reset emails reach real members, and `pnpm test:e2e` checks the email in Mailpit and deletes its test accounts.
- [x] Design it (spec): `/architect welcome email`
- [ ] Build it: `/develop welcome email`
  - [x] Local mail path, `email_sends` table with `claim_email_slot`, pgTAP (AC-1, 6 to 9)
  - [x] Thin thread: `after()` in sign up, transport, minimal English email, Playwright reads Mailpit and cleans up (AC-1, 4, 11)
  - [x] Full content in both languages, escaping, cap and failure handling, sweeper, privacy bullet, Vitest (AC-2, 3, 5 to 7, 11, 13)
  - [ ] Production: Resend domain and DNS at Shinjiru, Vercel env, hosted Supabase SMTP (AC-1, 10, 12)
Spec [0011](../specs/0011-welcome-email/index.md) · code in `src/lib/email/`, `src/lib/supabase/email-sends.ts`, `src/app/[locale]/sign-in/actions.ts`, `supabase/migrations/`, `e2e/`, `messages/`

### 7. Add a game I own · done
A member searches your own database first; if the game is there they mark "I own this", if not they enter it manually. Seeing who already owns a game helps avoid duplicate buys, but it is information only, never a block. This also wires up the "I own this" button on the game sheet.
**Done when:** a member can add a game they own; the search shows if the community already owns it (and who), and the member can still add themselves as an owner; the game's details are stored once and shared by all its owners; a member can add or remove themselves as an owner from the game sheet.
- [x] Design it (spec): `/architect add a game I own`
- [x] Build it: `/develop add a game I own`
  - [x] Database: migration (unique name, review columns, `search_games`, `add_game`, `set_game_reviewed`), foundation test update, pgTAP file 09 (AC-2, 4 to 6, 10, 12, 14)
  - [x] Thin thread to full form: `/games/new` with search, results with "I own this", manual form with every field, duplicate answer, Add tab on (AC-1 to 6)
  - [x] Cover: shrink and tint in the browser, server checks, upload and cleanup (AC-7, 8)
  - [x] Sheet dock: own state, add and remove with Undo, guest link, read only (AC-9 to 11)
  - [x] Admin review: viewer role, Review tab, `/admin/review` with two tabs; seeds marked reviewed; messages, metadata, browser checks (AC-12 to 15)
  - [x] Review editing (amendment 2026-11-24): editor modal, Chinese text, categories, owners, cover with recycle bin and daily purge, edit history, Chinese display (AC-16 to 25)
  - [x] Category groups (spec 0014, replaces the flat categories): feel, theme, and mechanics tables, fixed lists with Chinese and hints, editor picker in three sections (AC-1 to 10)
Spec [0013](../specs/0013-add-game-i-own/index.md) · [0014](../specs/0014-category-groups.md)

## Next: Easier sign in

An optional extra on top of member accounts. It is free, and email sign in stays.

### 24. Google sign in · done
Sign in or join with a Google account, with the community invite code still required for new members.
**Done when:** a returning member signs in with Google, a new person can join with Google only after the invite code, a member who registered by email reaches the same account, and email sign in works as before.
- [x] Design it (spec): `/architect google sign in`
- [ ] Build it: `/develop google sign in`
  - [x] Terms of Service page at `/terms` in both languages, with links (AC-13)
  - [ ] Setup and thin thread: Google Cloud and Supabase settings, button, returning member signs in, three early checks (AC-4, 8, 10, 12)
  - [ ] Invite gate for new accounts and linking by email (AC-2, 3, 5)
  - [ ] New member name and welcome email (AC-6, 7)
  - [ ] Page states, `/me`, messages in both languages, privacy note (AC-1, 9 to 11)
  - [ ] Tests, hand check list, auth `AGENTS.md` (AC-1 to 12)
  - [x] Cream Table colors on sign in, create account, forgot, and reset, matching the rest of the site (AC-14)
  - [x] Google path after the invite code: only the Google button and a "use email instead" link, no form (AC-15)
  - [x] Sign out loading view: game boxes going back on the shelf, for every member (AC-16)
Spec [0015](../specs/0015-google-sign-in.md), code in `src/lib/auth/google.ts`, `src/app/[locale]/sign-in/actions.ts`, `src/components/auth/google-button.tsx` (written and tested with stand ins; the boxes above wait for the real Google hand checks)

## Next: Community control

Lets one person manage who can join and who can review, without redeploying or writing SQL each time.

### 26. Super admin: invite code and admin roles · done
The super admin changes or removes the invite code and makes or removes admins from a page in the app. Admins can see and share the code.
**Done when:** a new code replaces the old one at once, removing it opens joining, a member made admin can review games, and nobody else can do any of this.
- [x] Design it (spec): `/architect super admin: invite code and admin roles`
- [x] Build it: `/develop super admin`
  - [x] Database: super_admin role, community_settings, code functions, pgTAP (AC-1, 2, 13)
  - [x] Thin thread: community page shows the code, joining reads the database (AC-2 to 4, 10, 14)
  - [x] Change and remove the code, open joining, join link (AC-4 to 9)
  - [x] Member list and admin roles, super admin protection (AC-11 to 13)
  - [x] Messages, privacy note, browser tests, notes, release steps (AC-14, 15)
Spec [0016](../specs/0016-super-admin-invite-roles/index.md), code in `src/lib/community/`, `src/components/community/`, `src/app/[locale]/admin/community/` (built and tested locally; the release steps on the real project are not run yet)

## Next: Tidier navigation

Keeps the nav for places to go, and puts the Add action where it is used.

### 27. Add button on the shelf · done
Add leaves the bottom bar and the desktop header, and becomes a round plus button floating at the bottom right of the shelf page.
**Done when:** no page shows Add in the nav, every signed in member sees the floating button on the shelf only, it opens the Add page, guests see none, and it never hides the last row of games.
- [x] Design it (spec): `/architect add button on the shelf`
- [x] Build it: `/develop add button on the shelf`
  - [x] Floating button on the shelf for members, with messages in both languages (AC-2 to 5, 7, 9)
  - [x] Remove Add from the nav and its unused styles, update `/design` and tests (AC-1)
  - [x] Browser checks at 360 and 1280, and docs (AC-4, 6, 8, 9)
Spec [0017](../specs/0017-shelf-add-button.md), code in `src/components/shelf/add-game-button.tsx` and `src/lib/app-shell/`

## Next: Discover top games

Shows the hobby's highest ranked games next to what the community owns.

### 28. BGG Top 1000 · in-progress
A Top 1000 page lists the shelf's games with a BoardGameGeek rank from 1 to 1000, owned or not, read from `games.bgg_rank` (filled by the n8n batch APIs). The list shows one rank range per page (`?page=1` to `10`, 100 ranks each), picked from ten rank chips or Previous and Next, in a List or Grid view; the tab remembers loaded pages for 5 minutes, and Back returns to the same row. Everyone gets a Top 1000 tab; admins get Top 1000 and Review in one cell with a small menu. Shelf cards and the game sheet show the rank (1 to 1000), and Add a game gets a Take photo button on phones.
**Done when:** `/top-1000` lists ranked games in both languages one rank range per page with the rank chips, Previous and Next, page memory, the List and Grid picker, and Back restore; the nav shows Top 1000 for every viewer and the admin menu cell; shelf cards and the sheet show "BGG #N" for ranks up to 1000; and Take photo works on a phone.
- [x] Design it (spec): `/architect BGG Top 1000`
- [ ] Build it: `/develop BGG Top 1000`
  - [x] View rebuild and the thin thread: `game_stats` exposes `bgg_rank`, cached blocks, a first list (AC-3, 7, 11, 12)
  - [x] Full list: rows, Grid and picker, block loading, states, Back restore (AC-4 to 6, 8 to 10)
  - [x] Nav: Top 1000 tab and the admin menu cell (AC-1, 2)
  - [x] Rank on shelf cards and the sheet chip (spec 0007 AC-23, 24; spec 0008 AC-23)
  - [x] Take photo on Add a game (spec 0013 AC-46, 47)
  - [x] Pages of one rank range each (100 ranks, `?page=1` to `10`), Option 1 rank grid chips, Previous and Next under the list, replacing the blocks of 50 (spec 0025 AC-1 to 9, 11 to 15)
  - [ ] Page memory: the tab remembers each loaded page for 5 minutes, plus the browser check (spec 0025 AC-10, build tasks 7 and 8)
Spec [0024](../specs/0024-bgg-top-200.md) (replaces 0018), pagination in [0025](../specs/0025-top-1000-pagination/index.md) (ratified), amendments in [0007](../specs/0007-community-shelf.md), [0008](../specs/0008-game-detail-sheet.md), [0013](../specs/0013-add-game-i-own/index.md)

## Next: Who is nearby

### 29. User location · in-progress
Members give where they live: tick "I live in Malaysia" for a short list of its 13 states and 3 federal territories, or untick it and search for their country. Until they pick, member pages and "I own this" send them to a "Where are you?" step. Signed in users see it beside game owners, and nobody else does. Searching by location comes later, with feature 14.
**Done when:** a new member cannot register by email without a location, a member without one is sent to the step from member pages and the Own button, members can change it on their profile, signed in users see owners' locations, and visitors never receive them.
- [x] Design it (spec): `/architect user location`
- [x] Build it: `/develop user location`
  - [x] Database, place rules and the picker on `/me`: columns, grants, trigger, `src/lib/location/`, Location section (AC-1, 2, 7, 8, 11)
  - [x] Joining: register field, the "Where are you?" step, sign in landing (AC-3, 4, 13)
  - [x] The gate: proxy check on member pages, Own actions (AC-5, 6, 13)
  - [x] Owner locations in the sheet and owner filter, privacy page, browser checks (AC-9, 10, 12)
Spec [0019](../specs/0019-user-location.md)

## Next: Add many at once

### 30. Batch add games (n8n API) · in-progress
Members list game names in a Google Form; n8n has an AI agent fill the details and fetches the real box art from BGG, then sends up to 10 games per request to a key protected API. Games land unreviewed with a "Via form" label for the admin to check. A website batch add comes later and reuses the same code.
**Done when:** n8n can send a batch with the key and get a result per game, matched members own the games, unmatched emails are kept for the admin until review, retries make no copies, dry run saves nothing, and Review shows "Via form".
- [x] Design it (spec): `/architect batch add games`
- [ ] Build it: `/develop batch add games`
  - [x] Database: `added_via`, submissions table, `batch_add_game` and `batch_member` with pgTAP tests (AC-4 to 7, 10, 12)
  - [x] Batch API thread: key check, parser, covers, runner, dry run, cache, logs (AC-1 to 3, 8, 9, 11 to 13, 16)
  - [x] Categories endpoint and the n8n guide (AC-15, 17)
  - [ ] Review page: "Via form" label, "(no account)" email, edit history (AC-7, 14)
  - [ ] BGG link and credit: `bgg_id` in the batch (database, parser, runner), link on fill, "Powered by BGG" on BGG linked game sheets, guide's BGG steps (AC-6, 7, 12, 17 to 19)
Spec [0020](../specs/0020-batch-add-games/index.md) · code in `src/lib/games/batch*.ts`, `src/app/api/v1/`, `supabase/migrations/20261203090000_batch_add_games.sql`

## Next: Fix many at once

### 32. Batch update games (Postman API) · in-progress
You pull the current details of games with gaps, ChatGPT writes the fixes, and Postman sends up to 10 games per request to a key protected update API that matches each game by id. Only the keys you send change (text, numbers, feel, theme and mechanic tags, and the cover), and every game that really changed goes back to To review.
**Done when:** Postman can pull game details with the batch key, send an update batch and get a result per game, sent values overwrite while left out ones stay, unknown slugs warn without wiping a group, a replaced cover's old file goes to the recycle bin, changed games land on To review with a history row, unchanged games stay reviewed, dry run saves nothing, and the guide holds the ChatGPT prompt and the update workbench.
- [x] Design it (spec): `/architect batch update games`
- [x] Build it: `/develop batch update games`
  - [x] Database: `batch_update_game` with pgTAP file 17 (AC-5, 6, 9 to 11, 14)
  - [x] Update API thread: route, parser, runner with cover upload and recycle bin, dry run, cache, logs (AC-1 to 4, 6 to 9, 12 to 16)
  - [x] Details endpoint with the `ids` and `missing` filters (AC-1, 17)
  - [x] Local end to end check, then the guide, ChatGPT prompt, update workbench, and Postman requests (AC-11, 12, 18, 19)
Spec [0023](../specs/0023-batch-update-games/index.md) · code in `src/lib/games/batch-update*.ts`, `src/lib/games/details-export.ts`, `src/lib/games/cover-trash.ts`, `src/app/api/v1/games/`, `supabase/migrations/20261213100000_batch_update_game.sql`, `docs/automation/002-Batch Update Games/`

## Next: Hear from members

### 31. Report an issue · done
A Report button in the header, beside the language menu, on every page and for everyone. It opens a menu to chat with the admin on WhatsApp, send an email, or copy the email address, each with a starter message that names the page. Nothing is stored in the app, and the bottom bar does not change.
**Done when:** anyone can open the menu from any page at 360px and 1280px, WhatsApp and email open with the page address in the message in English or Chinese, copy works with a fallback, and a missing contact value hides its item instead of breaking the page.
- [x] Design it (spec): `/architect report an issue`
- [x] Build it: `/develop report an issue`
  - [x] Contact values and links: `reportContact`, `reportLinks`, and their tests (AC-3, 4, 6)
  - [x] Header menu: Report button, WhatsApp, Email, Copy, hidden states, both languages (AC-1 to 7)
  - [x] Env example, privacy line, `/design`, `docs/design.md`, browser checks at 360 and 1280 (AC-6, 8, 9)
Spec [0022](../specs/0022-report-issue-menu.md) · design [3 options](https://claude.ai/artifact/KG7wELEH2dp2wYC4EHPWgA) · code in `src/lib/report/`, `src/components/app-shell/report-menu.tsx`

## Slice 3: Fill game details from online

### 10. Online game lookup · needs a decision
When a game is not in your own database, search an online board game source and copy the chosen result (cover, player count, play time, description) into your own database.
**Done when:** a member can search online, pick the right game, and its details are saved locally; if the online source fails, manual entry still works.
- [ ] Design it (spec): `/architect online game lookup`

### 11. Paste a link to auto fill · needs a decision
A member pastes a link to a game's page on a board game site and the form fills itself from that page, with manual entry as the last fallback.
**Done when:** a pasted link pre fills the add game form for supported sites, the member can correct any field before saving, and an unreadable link falls back to manual entry with a clear message.
- [ ] Design it (spec): `/architect paste a link to auto fill`

## Slice 4: Rate and discuss

### 12. Rating form · needs a decision
The standard form every member can fill once per game: best player count, time to learn (1 to 5), luck, strategy, entertainment, personal recommendation (each 1 to 10), and a comment. The game sheet and shelf show the community averages.
**Done when:** a member can submit and edit their own form for any game, the game sheet shows each member's answers and the community averages, and the shelf card shows the average recommendation.
- [ ] Design it (spec): `/architect rating form`

### 13. Comments
Free discussion under each game, separate from the rating form comment.
**Done when:** members can post, edit, and delete their own comments on a game sheet; visitors can read them.
- [ ] Build it: `/develop comments`

## Slice 5: Find games fast

### 14. Search & filters · in-progress
Search the shelf by name and filter by owner, player count, duration, and category, on one shelf (the By owner view goes away). The shelf opens on games members own (an "All owners" pick that can be removed to show every game). Rating filters come later.
**Done when:** search and filters narrow the shelf, filters combine, the URL reflects them so a filtered view can be shared, a no results state renders, and the shelf opens on owned games with "All owners" removable and "Search all games" offered when only unowned games match.
- [x] Design it (spec): `/architect search & filters`
- [ ] Build it: `/develop search & filters`
  - [x] Name search on one shelf, count, empty state, search in the address (AC-1, 2, 12 to 14, 17)
  - [x] Filters panel with players, chips, Back and address handling (AC-3, 5, 10, 11, 15)
  - [x] Owner, duration, and category filters (AC-4, 6 to 9)
  - [x] Remove the By owner view, both languages, `/design`, browser tests (AC-16, 18)
  - [ ] Owned games by default: the "All owners" pick, `games=all`, count and Clear all rules, "Search all games", both languages, browser checks (AC-19 to 25, build steps 8 to 11)
Spec [0021](../specs/0021-shelf-search-filters.md) · design [Design A](https://claude.ai/artifact/8ExoTAiDrhzQDhMxYm4H5m) · code in `src/lib/games/shelf-filter.ts`, `src/components/shelf/`

## Slice 6: Personal touches

### 16. Top 5 favorites
Each member picks and orders their personal top 5 games.
**Done when:** a member can choose up to 5 games, reorder them, and change them later.
- [ ] Build it: `/develop top 5 favorites`

### 17. Member profile page · needs a decision
A page per member showing the games they own, their ratings, and their top 5.
**Done when:** anyone can open a member's profile from a game sheet or the shelf and see their games, ratings, and top 5.
- [ ] Design it (spec): `/architect member profile page`

## Slice 7: Games to conquer

### 18. Wishlist (games to conquer)
Members add games they want but nobody owns yet; the shelf can switch between owned and wanted.
**Done when:** a member can add a wanted game (same lookup as adding an owned one), the shelf filters owned vs wanted, and a wanted game moves to owned when someone marks it as theirs.
- [ ] Build it: `/develop wishlist`

## Slice 8: Keep it tidy

### 19. Admin tools · in-progress
Admins fix wrong game data, merge duplicate games, remove bad comments, and manage members. First piece: the super admin deletes a junk or duplicate game, cover and all, from the Review page.
**Done when:** an admin can edit or merge games, remove comments, and disable a member; the super admin can delete a game from Review with a confirm that shows what goes with it; normal members cannot reach any of it.
- [ ] Design it (spec): `/architect admin tools` (still owed for merging duplicates and orphan cover cleanup; deleting a game is designed in spec 0013, AC-32 to AC-38)
- [x] Build it: `/develop delete a game`
  - [x] Database: super admin only delete policy, always log deletes, pgTAP file 15 and the file 04 update (AC-34, 36, 37)
  - [x] Thin thread: `checkSuperAdmin`, `deleteGame`, Delete button and dialog on both tabs, row gone after confirm (AC-32, 34, 36)
  - [x] Cover to the recycle bin, counted dialog text in both languages, busy and error states (AC-33, 35, 38)
  - [x] Browser check at 360 and 1280, seed note in `supabase/AGENTS.md` (AC-32 to 35, 38)
- [ ] Build it: `/develop search on review` (name, players, and mechanics, over the whole tab)
  - [x] Pure rules on the shelf's matching, with Vitest (AC-40, 42)
  - [x] Server read over the whole tab, choice lists on both tabs (AC-40)
  - [x] Search box, Filters panel, chips, empty state, both languages (AC-39, 41 to 45)
  - [ ] Run `e2e/review-search.spec.ts` against the local stack at 360 and 1280 (AC-39 to 43, 45)
- [ ] Build it: `/develop edit reviewed games and quick owners` (spec 0013 amendment 2026-12-22)
  - [ ] Database: `admin_update_game` keeps a reviewed game reviewed, new `admin_change_game_owner`, pgTAP file 21 (AC-50, 51, 55)
  - [ ] Thin thread: `changeOwner` action and owner chips with remove on a row (AC-54 to 56)
  - [ ] Add owner dialog with search, shared editor lists on both tabs (AC-53, 57)
  - [ ] Reviewed rows open the editor, Save and Cancel only, hint line, both languages (AC-48, 49, 52)
  - [ ] Vitest and the Playwright check `e2e/review-reviewed-edit.spec.ts` at 360 and 1280 (AC-48 to 57)

Spec [0013](../specs/0013-add-game-i-own/index.md) (delete a game amendment, AC-32 to AC-38; search on Review amendment, AC-39 to AC-45; edit reviewed games and quick owners, AC-48 to AC-57) · code in `src/app/[locale]/admin/review/actions.ts`, `src/components/review/`, `src/lib/games/review-filter.ts`

## Slice 9: Be found

### 20. SEO & share previews · needs a decision
Public pages are friendly to search engines and show a rich preview (cover, name) when shared in group chats or social media.
**Done when:** each public page has its own title and description, a sitemap lists every game page, game pages carry structured data, and shared links show a cover preview, in both languages.
- [ ] Design it (spec): `/architect SEO & share previews`

## Parked: Bigger image storage

Waits for a trigger below, so it does not take a slice yet. Agreed on 2026-11-27: today's storage is fine, so move only when the numbers say so.

### 25. Move images to a bigger image host · needs a decision
Move every image (game covers, up to 4 per game, and member photos) out of the Supabase `covers` bucket to an image host with more free room. The candidate is Cloudinary (free plan: 25 credits a month, shared across storage, bandwidth, and resizes, where 1 credit is 1 GB stored, 1 GB served, or 1,000 resizes; no paid overage, the account is limited when it runs out). Its real gain is a `next/image` loader that does the resizing, which takes that load off Vercel's image quota.
**Start when** any one is true: the `covers` bucket passes about 70% of its 1 GB; Supabase egress passes about 70% of its free 5 GB in a month; Vercel's image optimization use passes about 70% of its free quota in a month; or a planned image feature would clearly push one of these over. Check the usage pages about once a month.
**Why it can wait:** on 2026-11-27 the bucket held 13 covers, 492 KB (about 38 KB each, 150 KB cap, shrunk to WebP in the browser). The 1 to 2 year plan of 1,000 to 3,000 games with 4 images each is up to 12,000 images: about 0.46 GB at today's average, up to 1.8 GB if every image hit the cap. Visitors (100 to 500 a month) reach images through Vercel's image cache, so Supabase serves only cache misses. Until then, keep every image URL built in one place (like `coverUrl()` today), so the move stays small.
**Done when:** every existing image is copied to the new host and shows on home, shelf, the game sheet, and member pages with no visual change; new uploads (add a game, review editing, member photo) go to the new host with the same size cap; the recycle bin and daily purge delete files there; `pnpm seed:games` uploads there; the old bucket is emptied only after the copy is checked; and the new host's secret stays server only.
- [ ] Design it (spec): `/architect move images to a bigger image host`

## Deferred
Out of scope for the current build pass, kept so the plan stays honest.
- **Lending tracker**: mark games as lent out and returned · not needed for now, you only want to show what the community has
- **Big catalog import**: preload thousands of games from online · you chose to list only games members add
- **Malay language**: a third language · needs a decision
- **Usage analytics**: see how often the site is used · needs a decision
- **E2E and database tests in CI**: a GitHub Actions job running `supabase start`, pgTAP, and Playwright with `E2E_REGISTER=1` · from spec 0011
- **Edit history view**: show `game_edits` (before and after) on the Review page, maybe with an `edited_via` label · from spec 0023
- **Paging for game details**: add paging to `GET /api/v1/games/details` if the shelf passes a few thousand games · from spec 0023
- **Rating filters**: filter the shelf by time to learn, luck, strategy, and recommendation · waits for the rating form (feature 12), from spec 0021
- **Prebuilt Top 1000 pages**: serve each rank range as a prebuilt page from the CDN instead of the Server Action · only if the first page pick is measured above about 300ms, from spec 0025

## Legend

**The decision box.** Every feature carries exactly one, the sub task whose label ends with `(spec)`. Its wording varies (`Design it (spec)` normally, `Decide the stack (spec)` on Stack & architecture), so skills locate it by that `(spec)` suffix, never by an exact label. Every other box is an execution box and `/architect` never ticks one.

**Feature lifecycle**: the scope updates as a feature moves; each row is what it shows and who sets it:

| State | Set by | The feature shows |
|---|---|---|
| `planned` · needs a decision | `/scope` | one box: `Design it (spec): /architect <feature>` |
| `in-progress` (designed) | **`/architect` at spec capture** | `Design it` ticked; spec linked; `Build it: /develop <feature>` + **2 to 5 milestones**; the tier's closing boxes (`Verify it` Alpha+, `Test it` Beta+, `Review it` + `Document it` GA); any surfaced follow up enrolled |
| `in-progress` (building) | `/develop` | milestone sub boxes tick one by one; code pointer filled |
| `in-progress` (verified) | `/check verify` | `Build it` + milestones ticked; `Verify it` ticked |
| `done` | **you, when you decide it is** (any skill sets it when you say so); `/sync` reconciles | boxes you ran ticked, skipped ones marked skipped; the tier's last stage (`Prototype` → after `/develop`; `Alpha` → after `/check verify`; `Beta`/`GA` → after `/test`) is the suggested point to call it done; `/sync` captures conventions |

- **Next step** = the first unticked box (always a command or a tracked milestone).
- **needs a decision** = run `/architect` first; otherwise straight to `/develop` (or `/audit` for standards & tooling). The tag drops once the spec is captured.
- **Atomic build tasks live in the spec's `## Build plan`, not here**: the scope carries only the milestone rollup.
- **Status** `planned` → `in-progress` → `done`, plus `existing` (pre workflow) and `dropped` (de scoped, kept for history).
- **Approach tag** beside a heading (e.g. `· Facade`) overrides the project default for that feature; no tag = inherits it.
- **Workflow tier tag** beside a heading (e.g. `· GA`, `· Prototype`) sets that one feature's rigor above or below the project default; no tag inherits the default. It decides the feature's check boxes and each skill's next suggestion.
- **Workflow** (header line) is the project default, what runs after `/develop`: **Prototype** = nothing (trust develop's own build time self check); **Alpha** = `/check verify`; **Beta** = `/check verify` then `/test`; **GA** = adds a fresh model `/check review` then `/document`. A feature built on an unratified decision (an `Assumed` spec) stays flagged, but that never blocks `done`.
- **Pointer line** (`spec <n> · code in <path>`): the spec link added by `/architect`, the code path by `/develop`.
