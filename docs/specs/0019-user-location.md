# 0019. User location: a state or a country for every member

**Date**: 2026-12-02
**Status**: In Progress

## Update: 2026-12-12

- Redesigned before any build. Location is now a Malaysian state or federal territory (16 places), or a country elsewhere. The area (town) field, the town list and the "Use my location" GPS button are gone.
- One searchable picker on all three screens, from the [User location: 3 screens canvas](https://claude.ai/artifact/24qVzBhS42iNGedJCpVmYt), saved at [docs/design/auth/User location 3 screens.html](<../design/auth/User location 3 screens.html>).
- The step is now a hard gate for member pages (`/me`, `/games/new`, `/admin/*`) and the "I own this" button. The proxy reads the profile on those requests only; no token hook (changed after the cross check). Home, shelf and game pages stay open.
- Owner lists show "Penang, Malaysia" or the country name. Chinese pages show Chinese names, and search matches both languages.
- The real project has no location columns, so the migration is a plain add (old AC-14 dropped). No SQL prefill for existing members: the gate asks each one.
- Picker changed after the first build, from a user review of the screens: a tick "I live in Malaysia" (ticked to start) sits above the field. Ticked, it opens a short list of the 16 Malaysian places with no search box. Unticked, it opens a country search with Malaysia removed. Changing the tick clears the pick. On desktop the card sits at the top center so the list opens into free space. Mock: the [User location v2 artifact](https://claude.ai/artifact/4jGT8wuktmg4N1913FQsth).
- Cross check fixes: one shared `needsLocation` rule, one `landingAfterSignIn` helper, exact gated paths (GET only), owner row shape, sheet cache clearing, `/location` failure handling, and the rollout note.

## Summary

Every member gives where they live: one of Malaysia's 13 states or 3 federal territories, or their country if they live elsewhere. They pick it from one searchable list when they register by email, on a "Where are you?" step after a Google sign in, and they can change it on their profile. Until a member has picked, member pages and the "I own this" button send them to that step. Only signed in people ever see locations, shown beside game owners as "Penang, Malaysia" or "Singapore".

## Context

The group meets in person, so knowing who is nearby decides whom you borrow a game from. `profiles` holds no location today, and location must later work as a search filter (feature 14), so it has to be stored as exact values, not free text.

Members join two ways. The email form can ask for anything, but Google tells us nothing about where a person lives, and the account exists the moment Google answers. So "mandatory" has to be enforced after sign in, on later visits too, without slowing down the pages everyone browses. The proxy (`src/proxy.ts`) already verifies the session on every signed in request, and member pages already read the member's profile row through `getViewer` (`src/lib/auth/viewer.ts`).

The home page, shelf and game sheet are read once and cached for everyone (spec 0009). Anything only signed in people may see cannot be part of those cached reads. A location is personal data, so it stays coarse (a state, never a town or coordinates) and is hidden from visitors in the database itself, not only in the page.

## Requirements

**User stories**:
- As a new member, I want to pick where I live in a few taps, so others know if I am nearby.
- As an admin, I want every active member to have a location, so the later "near me" search works.
- As a signed in member, I want to see where each owner of a game lives, so I know whom to ask.
- As a member, I want to change my location when I move.

**Acceptance criteria**:
- **AC-1**: A location is one of two shapes. In Malaysia: country `MY` and one of 16 state keys. Elsewhere: a two letter country code and no state. Both empty is allowed only for an account that has not picked yet. The database refuses any other mix, an unknown state key, and a country that is not two capital letters; the app also refuses a code that is not in its country list.
- **AC-2**: One picker is used everywhere. A tick "I live in Malaysia" starts ticked. Ticked, the field opens a list of two groups with no search box: "Malaysia · states" (13) and "Malaysia · federal territories" (Kuala Lumpur, Labuan, Putrajaya). Unticked, it opens a search box over every other country (Malaysia left out, A to Z in the page language); typing filters ignoring capitals and matches the name in the page language and the English name. Changing the tick clears the pick, so a state never goes with another country. No match shows a translated "No country matches" line. The placeholder and hint say state or country to match the tick. It works by keyboard (arrows, Enter, Escape), every row is at least 44px tall, and nothing scrolls sideways at 360px.
- **AC-3**: The email create account form shows the picker after Username, with a hint. Without a location no account is made, the picker shows the error "Choose where you live." with a red border, and the other typed values and the picked place (if any) are kept. A valid location is saved on the new profile.
- **AC-4**: After a successful sign in (Google or email), an active member with no location lands on `/{locale}/location` ("Where are you?") before `next`. After saving they land on `next`. A member who has a location, and a disabled member, go straight to `next`. A new Google member always meets this step.
- **AC-5**: While an active member has no location, loading `/me`, `/games/new`, `/admin` or any page under `/admin/` sends them to `/{locale}/location?next=<that path>`. Home, shelf, game pages, privacy, terms and the step itself stay open. The step offers Sign out and has no way to skip.
- **AC-6**: While an active member has no location, "I own this" and "Remove" on the game sheet are refused, and tapping them sends the member to the step with `next` set to that game's page. Nothing is written.
- **AC-7**: `/me` has a Location section under Display name: the picker set to the current place, a "Save location" button, and "Saved." after a save. A disabled member sees the place as text, with no picker. There is no way to clear a location. Right after any save, member pages and the Own button work with no further redirect.
- **AC-8**: A location reads "Penang, Malaysia" (state name, then the country) or just the country name ("Singapore"), in the page language, on the step, `/me`, and every owner list. A country code the browser cannot name shows the code itself.
- **AC-9**: Signed in users see each owner's location in the game sheet's owner list (modal and `/games/[id]`) and in the shelf's owner filter list. An owner with no location shows nothing extra, and on `/games/[id]` owner rows do not jump when locations arrive.
- **AC-10**: A visitor who is not signed in never receives location data: not in the page, not in a cached read, not from the database API. After sign out, no location stays on screen or in the sheet's client cache.
- **AC-11**: All new text is in `en.json` and `zh.json`, including the 16 state names (槟城, 雪兰莪, 吉隆坡 and so on). Country names come from the browser's own list for the page language.
- **AC-12**: The privacy page says we store a member's state or country, that only signed in members see it, and that it is shown beside the games they own.
- **AC-13**: A failed profile read never blocks anyone: the proxy lets the request through, sign in goes to `next`, and the step still shows the form.

## Options considered

How the gate learns "this member still needs a location". Because home, shelf and game pages stay open, the gate guards only three path families plus one action.

### Option 1: Read the profile on gated requests only

The proxy reads the member's profile row only when a signed in member loads `/me`, `/games/new` or an admin page; the Own actions read it themselves.

**Pros**:
- Always fresh: saving lifts the gate at once, with no token refresh.
- Nothing to set up and nothing that can break sign in.

**Cons**:
- One small read on each load of a gated page (those pages already read the profile for the nav).

### Option 2: Claim from a custom access token hook

A Postgres function that Supabase Auth calls on every token issue adds `location_needed`; the proxy reads it from the claims.

**Pros**:
- No database read in the proxy for most requests.

**Cons**:
- Up to an hour stale, so saving must refresh the token and a stale "needed" must be double checked anyway.
- A dashboard switch per project, and a hook error or slow query fails every sign in and token refresh.

### Option 3: Flag copied into `app_metadata` by a trigger

**Pros**:
- No dashboard switch.

**Cons**:
- Same staleness as Option 2, plus a trigger in `public` writing into Supabase's own `auth.users`.

## Decision

**Chosen option**: Option 1: read the profile on gated requests only.

`profiles` gets `location_country` and `location_state`, hidden from visitors by column grants; one pure `needsLocation` rule decides who is asked; the proxy applies it on gated page loads, the sign in actions and the Own actions apply it too.

**Implementation skills**: `supabase` (`supabase/agent-skills`, `.claude/skills/supabase/`) · `supabase-postgres-best-practices` (`supabase/agent-skills`, `.claude/skills/supabase-postgres-best-practices/`) · `vercel-react-best-practices` (`vercel-labs/agent-skills`, `.claude/skills/vercel-react-best-practices/`)

**Design source**: the [User location: 3 screens canvas](https://claude.ai/artifact/24qVzBhS42iNGedJCpVmYt), saved at [docs/design/auth/User location 3 screens.html](<../design/auth/User location 3 screens.html>). Board 1 is the Google step, board 2 `/me`, board 3 the register form, board 4 the picker alone.

## Rationale

The gate covers only a few rarely visited pages, so a live read there costs a handful of queries per member and nothing on the pages everyone browses. A token claim would save those few reads but bring staleness, a token refresh after saving, a double check, a dashboard switch, and a single function that could stop all sign ins. For a hobby sized group that trade is not worth it. (The first draft chose the hook while the gate still covered every page; keeping public pages open removed its reason.)

Two columns with readable keys (`MY`, `penang`) beat one ISO code column (`MY-07`) because the later filter and any SQL you write by hand read plainly, and the database rule is a simple check. Dropping the town and GPS follows from "state is enough": 16 places take one tap, so GPS would save nothing while costing a permission prompt, a 1,135 row list and border mistakes.

Public pages stay open while a member has no location (your choice). Every member write is still behind the gate: `/games/new`, `/admin/*` and `/me` by the proxy, and the Own actions on the open sheet by their own check.

## Feature design

**Data model** (all on `public.profiles`; the real project has neither column yet):

| Column | Type | Null | Rule |
|---|---|---|---|
| `location_country` | text | yes | `^[A-Z]{2}$` (ISO 3166 alpha 2 code) |
| `location_state` | text | yes | one of `johor`, `kedah`, `kelantan`, `melaka`, `negeri-sembilan`, `pahang`, `penang`, `perak`, `perlis`, `sabah`, `sarawak`, `selangor`, `terengganu`, `kuala-lumpur`, `labuan`, `putrajaya` |

Check constraint `profiles_location_shape` allows exactly: both null; or `location_country = 'MY'` and `location_state` set; or another country and `location_state` null. A second check limits `location_state` to the 16 keys. No index yet (feature 14 adds one with the search).

Grants follow the explicit column lists in `20261109090000_username.sql`: add `select (location_country, location_state)` and `update (location_country, location_state)` for `authenticated` only; `anon` keeps its own list without them. The existing row policy already limits updates to the member's own row while active, and `guard_profile_update` keeps `role` and `status` untouched.

`private.handle_new_user()` also reads `location_country` and `location_state` from the sign up metadata and writes them only if they form a valid shape; otherwise both stay null (Google metadata never has these keys). It never raises.

**Rules and places** (`src/lib/location/`, pure):
- `rules.ts`: `needsLocation(status, country)` is true exactly when `status` is `active` and `country` is null. The proxy, the sign in helper, the `/location` page and the Own actions all use it.
- `states.ts`: the 16 keys in two groups (13 states, 3 territories), English names, aliases (`kuala-lumpur`: KL; `penang`: Pulau Pinang; `melaka`: Malacca; `negeri-sembilan`: N9). Display names come from `location.states.*` messages.
- `countries.ts`: the assigned ISO 3166 alpha 2 codes. Names from `Intl.DisplayNames([locale], { type: "region" })`, English names from the same with `"en"` for search; an unnamed code shows the code.
- `validate.ts`: form values to a location or a field error code (`required`, `invalid`); used by every action.
- `search.ts`: builds the grouped options for a locale and filters them by a query.
- `format.ts`: `formatLocation(location, locale, stateName)` to "Penang, Malaysia" or "Singapore"; always run on the server.

**Gate** (`src/lib/auth/guards.ts` and `src/proxy.ts`):
- `locationGatedPath(path)` (pure): true for `/me`, `/games/new`, `/admin` and anything under `/admin/`, after the trailing slash strip `authRedirect` already does.
- `updateSession` returns `{ session, supabase }` (`supabase` is null for a visitor), so the proxy can read without building a second client.
- The proxy runs the gate only for a GET or HEAD request from a signed in member on a gated path, after `authRedirect`. It reads `status, location_country` for the session's user id; if `needsLocation`, it redirects to `/{locale}/location?next=<path>`; on a read error it lets the request through. Server Action posts are never redirected.

**Picker** (`src/components/location/location-picker.tsx`, client): follows the hand built combobox in `src/components/shelf/owner-filter.tsx` (input with `role="combobox"`, listbox, arrow keys), adding groups and two looks: `scene` (52px, inside `.auth-scene`) and `plain` (44px, visible label, on `/me`). It posts two hidden inputs, `locationCountry` and `locationState`. Props: starting value, look, label, error message, and the translated option names built on the server.

**Surface**:

| Piece | Kind | Inputs | Outputs | Auth | Key errors |
|---|---|---|---|---|---|
| `src/lib/location/` | pure | form values, locale, query | validated location, options, display text, `needsLocation` | n/a | field codes `required`, `invalid` |
| `LocationPicker` | client component | value, look, label, error, options | `locationCountry`, `locationState` | n/a | none |
| `signUpWithEmail` | Server Action (changed) | adds the two fields | sends `location_country`, `location_state` in `options.data`; `values` keep the pick on error | invite gate as today | `location` field error |
| `landingAfterSignIn(locale, next, userId)` | server helper | locale, `next`, user id | `/location?next=…` or `next` | called after the session is saved | a failed read returns `next` |
| `signInWithEmail`, `signInWithGoogle` | Server Actions (changed) | as today | `goTo` the helper's answer | as today | as today |
| `proxy.ts` gate | proxy (changed) | method, path, session | redirect to the step or continue | session | a failed read continues |
| `/{locale}/location` | page (`noindex`, title "Where are you?") | `next` | the step inside `AuthScene` with Sign out | signed in; guests go to `/sign-in?next=/location` | a member who no longer `needsLocation` goes to `next`; a failed read shows the form; `next` that is `/location` becomes `/` |
| `saveLocation` | Server Action | two fields, `next`, `locale`, `mode` (`step` or `me`) | writes both columns in one update (state null outside Malaysia); `step` redirects to `safeNext(next)`, `me` returns `FormState` with `ok` | signed in, active (row policy) | field errors, `generic` |
| `markOwned`, `unmarkOwned` | Server Actions (changed) | game id | refuse with `{ error: "location" }` when `needsLocation` | signed in | `location` |
| `OwnButton` | client (changed) | the `location` error | navigates to `/location?next=/games/<id>` | n/a | none |
| `getMemberLocations(ids, locale)` | server read, cookie client | member ids, locale | map of id to formatted text; empty for guests | signed in | on failure returns empty |
| `sheet-store` | client (changed) | sign out submit; `/sign-in` or `/location` mount | `clear()` empties the cached sheets | n/a | none |

**How locations reach the screens** (never through the `"use cache"` reads):
- Shelf owner filter: `ShelfLoader` (already per request, inside `Suspense`) calls `getMemberLocations` for signed in users; each `FilterOwner` gains `location: string | null`. The owner search does not match location text, and owner ranking is unchanged.
- Game sheet modal: `loadGameSheet` adds `location: string | null` to each owner row in `SheetData` for signed in users. `clear()` runs when the sign out button submits, and when `/sign-in` or `/location` mounts (sign in itself redirects on the server, so those pages are where the browser can drop what a visitor cached).
- `/games/[id]`: the cached sheet renders as the `Suspense` fallback with an empty, fixed height location line, and a child that reads the session renders it again with locations. The fallback never receives location props.

**Value sourcing**:

| Action | Value | Source |
|---|---|---|
| Picker | state choices, names | `states.ts` keys; names from `location.states.*` messages |
| Picker | country choices, names | `countries.ts` codes minus `MY`; `Intl.DisplayNames` for the page locale, A to Z with `Intl.Collator(locale)` |
| Picker search | what a query matches | page language name, English name, countries only (states are a plain list); the aliases in `states.ts` are kept but the picker no longer uses them |
| Sign up | saved location | form fields, validated in the action, then `options.data`, then the trigger |
| Sign in | whether to ask | `landingAfterSignIn`: `profiles.status` and `location_country` through `needsLocation` |
| Proxy | gated paths | `locationGatedPath`; method from the request |
| Proxy | whether to redirect | the member's `profiles` row via the `updateSession` client, through `needsLocation` |
| Own actions | whether to refuse | the member's `profiles` row, through `needsLocation` |
| After the step | where to go | `next` through `safeNext()`; `/location` itself becomes `/` |
| Owner lists, `/me`, step | "Penang, Malaysia" or "Singapore" | `formatLocation` on the server, state names from `getTranslations("location")` |

**Key invariants**:
- No cached read, no `Suspense` fallback, and nothing readable by `anon` ever holds a location.
- `needsLocation` is the only definition of "must be asked".
- The gate never runs for visitors, for non GET requests, or on `/location` itself.
- Location is never logged on the server, and no location change calls `revalidateGames` (nothing cached holds it).
- A location read that fails never breaks a page or blocks a sign in.

**Security model**: a member writes only their own location, and only while active. Every signed in user, including one without a location and a disabled one, may read all locations. Visitors may read none, enforced by column grants. Sign up metadata is typed by the person, so the trigger validates it; it can only affect their own row. The gate is an app rule: a member calling the database API directly could still add games or own them without a location, which only skips the step for themselves. Being signed in depends on the soft invite gate (spec 0010), so treat locations as visible to anyone determined to get an account.

**Configuration required**: none. No new env vars, services or dashboard settings.

**Critical test scenarios**:
- Database: each valid and invalid shape; unknown state key refused; `anon` cannot select the columns; a member updates only their own; a disabled member cannot; bad metadata still creates the account, verifies **AC-1**, **AC-3**, **AC-10**.
- Unit: `needsLocation`, `locationGatedPath` (with and without a trailing slash, `/admin`, `/administrator` not gated), validate, search (aliases, English on `zh`, no match), format (unknown code), verifies **AC-1**, **AC-2**, **AC-5**, **AC-8**.
- Unit: the proxy gate redirects a GET on `/me`, passes a POST, passes a visitor, and passes when the read fails; `markOwned` refuses an unlocated member, verifies **AC-5**, **AC-6**, **AC-13**.
- Browser: register with a location and see it on `/me`; register without one and see the error with values kept, verifies **AC-3**, **AC-7**.
- Browser: sign in without a location, land on the step, open `/me` and be sent back, save, land on `next`, open `/me` with no redirect, verifies **AC-4**, **AC-5**, **AC-7**.
- Browser: an unlocated member taps "I own this" and lands on the step, verifies **AC-6**.
- Browser: a visitor sees no location in the sheet or owner filter; a member does; after sign out it is gone, verifies **AC-9**, **AC-10**.
- Browser: the picker by keyboard, at 360px and 1280px, in both languages, verifies **AC-2**, **AC-11**.

## Build plan

Tracer bullet: one real path from database to screen first, then each strand.

1. Migration (two columns, both checks, grants, trigger change), pgTAP tests, regenerated types, and seed locations (Penang for all local members but one, left empty for the gate tests), satisfies **AC-1**, **AC-10**
2. `src/lib/location/` (rules, states, countries, validate, search, format) with tests, plus the messages and 16 state names in both languages, satisfies **AC-1**, **AC-2**, **AC-8**, **AC-11**
3. Thin thread: `LocationPicker`, `saveLocation` (mode `me`), and the Location section on `/me`, satisfies **AC-2**, **AC-7**
4. Create account form and `signUpWithEmail`, satisfies **AC-3**
5. `/location` page, `saveLocation` mode `step`, `landingAfterSignIn`, and both sign in actions, satisfies **AC-4**, **AC-13**
6. Gate: `locationGatedPath`, `updateSession` returning the client, the proxy read; the Own actions and `OwnButton`, satisfies **AC-5**, **AC-6**, **AC-13**
7. Owner locations in the game sheet (modal and page) and the owner filter; `sheet-store.clear()` on sign out and on the sign in and location pages, satisfies **AC-8**, **AC-9**, **AC-10**
8. Privacy page text; browser checks at 360px and 1280px in both languages, satisfies **AC-11**, **AC-12**

## Consequences

**Positive**:
- Every active member ends up with a location, in values the later filter can match exactly.
- Browsing pages cost nothing extra; no new service, bill, secret or dashboard setting.

**Negative / tradeoffs**:
- Each load of `/me`, `/games/new` or an admin page does one extra small read in the proxy.
- A state is coarse: two members in Selangor may still be an hour apart.
- Signed in readers of the sheet and owner filter cost one extra database read.
- The create account form gets one more field.
- On release, every existing member, the admins included, meets the step on their next sign in or their next visit to a member page.

**Neutral**:
- The session is now read in the shelf and the game sheet, which differs from the auth rule in `src/lib/auth/AGENTS.md`; update that note.
- The proxy now reads the database on gated paths, not only for game ids.

## Follow-up

- [ ] Tell the group before release that everyone will be asked once where they live.
- [ ] `data/malaysia-areas.csv` and the old design `docs/design/auth/User location step.html` are no longer used. Say if you want the CSV deleted; the old board can stay as history.
- [ ] Native reader check of the new Chinese text, the state names most of all.
- [ ] Later spec (with feature 14): search games owned in a state or country, and index those columns then.
