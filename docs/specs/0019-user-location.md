# 0019. User location: ask at sign up, show it to signed in members

**Date**: 2026-12-02
**Status**: Proposed

## Summary

Every member gets a location: area and state in Malaysia (for example "Bayan Lepas, Penang"), or just the country elsewhere. New members must give it when they join, a "Use my location" button can fill it in, and only signed in people can see it. The button matches your position against our own list of Malaysian towns on your phone, so no outside service is used and your coordinates are never sent or saved. Searching games by location comes later.

## Context

The group meets in person, so knowing who is nearby decides who you can borrow a game from. Today `profiles` holds no location at all. You also want location to become a search filter later, so it has to be stored in a way that can be filtered, not as one free sentence.

Three facts shape the design. The home page, shelf and game sheet are read once and cached for everyone, so anything only signed in people may see cannot be part of those cached reads. Members join two ways (email form and Google), and Google tells us nothing about where a person lives. Existing members get "Bayan Lepas, Penang" by SQL that you run by hand, so the migration must cope with columns that already exist.

A location is personal data. It is kept coarse (a town or suburb, never coordinates) and hidden from visitors.

## Requirements

**User stories**:
- As a new member, I want to give my location once, quickly, so others know if I am nearby.
- As a signed in member, I want to see where a game's owners are so I know whom to ask.
- As a member, I want to change my location when I move.

**Acceptance criteria**:
- **AC-1**: A location is one of two shapes. In Malaysia: country `MY`, one of 16 states or territories, and an area of 2 to 60 characters. Elsewhere: a country only, with no state or area. The database refuses any other mix.
- **AC-2**: The email create account form has Country (Malaysia chosen first), State and Area. Without a valid location no account is made, each bad field shows a translated error, and typed values are kept. A valid location is saved on the new profile.
- **AC-3**: After a successful sign in (Google or email), an active member with no location lands on `/{locale}/location` ("Where are you?", design A) before `next`. After saving they land on `next`. A member who has a location, and a disabled member, go straight to `next`. A new Google member always meets this step.
- **AC-4**: The step can be left (close, or sign out). The member then stays signed in and is asked again at their next sign in. Nothing else blocks them.
- **AC-5**: `/me` shows the member's location and lets an active member change it. A disabled member sees it but cannot change it.
- **AC-6**: In Malaysia the Area field suggests areas of the chosen state from our checked list. On the location step and `/me`, it also suggests areas members already use. The create account form shows the checked list only.
- **AC-7**: Any area may be typed. Before saving it is trimmed and repeated spaces become one. If it differs only in capitals from a suggestion, the suggestion's spelling is saved. Changing the state clears the area.
- **AC-8**: "Use my location" asks the browser for the position, picks the nearest place in our list that has coordinates, and fills Country, State and Area for the person to check. Nothing is saved until they submit, and the coordinates never leave the browser.
- **AC-9**: If permission is refused, the position fails or takes over 10 seconds, or the nearest place is more than 15 km away, a translated message asks them to choose by hand. The fields still work.
- **AC-10**: Signed in users see each owner's location in the game sheet (modal and `/games/[id]`) and in the By owner view, as "Area, State" or the country name. A member with none shows nothing.
- **AC-11**: A visitor who is not signed in never receives location data, in the page, in a cached read, or from the database API. After sign out, no location stays on screen or in the sheet's cache.
- **AC-12**: All new text is in `en.json` and `zh.json`, including the 16 state names. Country names follow the page language. Area names show as stored. No sideways scroll at 360px.
- **AC-13**: The privacy page says that we store a location, who sees it, and that the position used by the button is not kept. It credits OpenStreetMap for the area names.
- **AC-14**: The migration runs cleanly whether or not the three columns already exist and hold values.

## Options considered

### Option 1: Three columns and our own area list (chosen)

Store country, state and area separately. Keep a checked list of towns with coordinates in the code and match GPS against it in the browser.

**Pros**:
- Filtering by state or area later is a plain column match.
- No outside service, key, cost, or position sharing.

**Cons**:
- The list needs checking and now and then updating.
- Nearest point matching can pick the wrong town near a border.

### Option 2: Three columns and an outside geocoding service

The same storage, with BigDataCloud, Geoapify or Google turning coordinates into a place name.

**Pros**:
- Better border accuracy, and it knows every country.

**Cons**:
- The member's position goes to another company.
- Their spellings may not match our suggestions. Each has limits, a key, a credit line, or a billing account.

### Option 3: One free text location column

**Pros**:
- Smallest change.

**Cons**:
- "Seri Kembangan" and "Sri Kembangan, Selangor" become different places, which breaks the later filter.

## Decision

**Chosen option**: Option 1: three columns and our own area list.

`profiles` gets `location_country`, `location_state` and `location_area`, hidden from visitors by column grants, filled through one shared form block, with GPS matched in the browser against a checked OpenStreetMap list.

**Implementation skills**: `supabase` (`supabase/agent-skills`, `.claude/skills/supabase/`) · `supabase-postgres-best-practices` (`supabase/agent-skills`, `.claude/skills/supabase-postgres-best-practices/`) · `vercel-react-best-practices` (`vercel-labs/agent-skills`, `.claude/skills/vercel-react-best-practices/`) · `shadcn` (`shadcn-ui/ui`, `.claude/skills/shadcn/`)

**Design source**: design A, "One form", on the [location step board](https://claude.ai/artifact/LkguDRwH1tpFf7JuCg1HQY), saved at [docs/design/auth/User location step.html](<../design/auth/User location step.html>). One block holds, top to bottom: "Use my location", Country, State, Area. State and Area show only for Malaysia.

## Rationale

The later search is the strongest force: it needs values that compare exactly, so country is a code, state is one of 16 fixed keys, and area is nudged toward known spellings while still allowing a missing place. A town list is needed for suggestions anyway, so giving it coordinates gets the GPS button almost free. That avoids sending positions to a third party for a hobby sized community. The border mistakes are acceptable because the person sees and corrects the result before saving.

Asking at sign in only was your choice. It keeps public pages cached and adds no database check to each visit, at the price that "mandatory" can be skipped by closing the page (AC-4).

## Feature design

**Data model** (all on `public.profiles`):

| Column | Type | Null | Rule |
|---|---|---|---|
| `location_country` | text | yes | two capital letters (ISO code) |
| `location_state` | text | yes | one of `johor`, `kedah`, `kelantan`, `melaka`, `negeri-sembilan`, `pahang`, `penang`, `perak`, `perlis`, `selangor`, `terengganu`, `sabah`, `sarawak`, `kuala-lumpur`, `labuan`, `putrajaya` |
| `location_area` | text | yes | 2 to 60 characters after trimming |

A check constraint (a rule the database enforces on each row) allows exactly: all three empty; or country `MY` with state and area set; or another country with state and area empty. Empty stays allowed because Google accounts are created before the person answers.

Add the columns with `add column if not exists`, and the constraints after dropping any of the same name (AC-14). Grant `select` and `update` on the three columns to `authenticated` only, never `anon`. The existing row policies already limit updates to the member's own row while active.

`private.handle_new_user()` also reads `location_country`, `location_state` and `location_area` from the sign up metadata. It writes them only if they form a valid shape, and otherwise leaves all three empty. It never makes sign up fail.

**Area list**: `data/malaysia-areas.csv` (`state,area,type,lat,lon`, 1,135 rows from OpenStreetMap, checked by you). `scripts/build-areas.mjs` turns it into `src/lib/location/areas.json`, loaded in the browser only when a location form is open. A row you add without coordinates is a suggestion only and GPS skips it.

**Surface**:

| Piece | Kind | Inputs | Outputs | Auth | Key errors |
|---|---|---|---|---|---|
| `src/lib/location/` | pure | form values, area lists, coordinates | validated location, display text, nearest place | n/a | field codes |
| `LocationFields` | client component | starting values, suggestions, labels, errors | `locationCountry`, `locationState`, `locationArea` | n/a | GPS messages |
| `signUpWithEmail` | Server Action (changed) | adds the three fields | passes them as sign up metadata | invite gate as today | field errors |
| `signInWithEmail`, `signInWithGoogle` | Server Actions (changed) | as today | redirect to `/location?next=…` or `next` | as today | a failed location read goes to `next` |
| `/{locale}/location` | page | `next` | the step inside `AuthScene`, with a Sign out button | signed in; guests go to `/sign-in` | a member who has a location goes to `next` |
| `saveLocation` | Server Action | the three fields, `next`, `locale` | saved row, then `next` (step) or `ok` (`/me`) | signed in, active | field errors, `generic` |
| `getMemberLocations(ids)` | server read, cookie client | member ids | map of id to location, empty for guests | signed in | on failure returns empty |
| `getUsedAreas()` | server read, cookie client | none | distinct areas per state | signed in | on failure returns empty |

**How locations reach the screens** (never through the `"use cache"` reads):
- By owner view: `ShelfLoader` (already per request) reads them for signed in users and passes them to `OwnerShelves`.
- Game sheet modal: `loadGameSheet` adds them to `SheetData` for signed in users. The client sheet cache is cleared on sign in and sign out.
- `/games/[id]`: the cached sheet renders as the `Suspense` fallback, and a child that reads the session renders it again with locations.

**Value sourcing**:

| Action | Value | Source |
|---|---|---|
| Any form | country choices and names | a fixed list of ISO codes in `src/lib/location/`, names from `Intl.DisplayNames(locale)` |
| Any form | state choices and names | the 16 keys, names from `location.states.*` messages |
| Any form | area suggestions | `areas.json` for the state; plus `getUsedAreas()` on the step and `/me` |
| GPS | country, state, area | nearest `areas.json` row with coordinates (great circle distance) to `navigator.geolocation`; country is `MY` |
| Save | stored spelling | the typed area, tidied, then matched ignoring capitals against the same suggestions, built again on the server |
| Sign up | saved location | form values, validated in the action, then sign up metadata, then the trigger |
| Sign in | whether to ask | `profiles.location_country` is null and `status` is `active`, for the session's user id |
| After the step | where to go | `next` through `safeNext()` |
| Owner lists | "Bayan Lepas, Penang" or "Singapore" | area plus state name when `MY`, else the country name |

**Key invariants**:
- No cached read, and nothing readable by `anon`, ever selects a location column.
- Coordinates are never put in a request, a database, or a log.
- Location is never logged on the server.
- A location read that fails never breaks a page or blocks a sign in.
- Role and status stay untouched by every location write.

**Security model**: a member writes only their own location, and only while active. Every signed in user, including a disabled one, may read all locations. Visitors may read none, enforced by column grants and not only by the page. Sign up metadata is typed by the person, so the trigger validates it; it can only affect their own row. Being signed in depends on the invite gate, which is soft (spec 0010), so treat locations as visible to anyone determined to get an account.

**Configuration required**: none. No new env vars or services. Geolocation needs HTTPS (or `localhost`).

**Critical test scenarios**:
- Database: each valid and invalid shape; `anon` cannot select the columns; a member updates only their own; a disabled member cannot; bad metadata still creates the account, verifies **AC-1, AC-2, AC-11, AC-14**.
- Unit: tidying and spelling match; nearest place; over 15 km gives none, verifies **AC-7, AC-8, AC-9**.
- Browser: register with a location and see it on `/me`; sign in without one, meet the step, save, land on `next`, verifies **AC-2, AC-3, AC-5**.
- Browser: stubbed position fills the fields; refused permission shows the message, verifies **AC-8, AC-9**.
- Browser: a visitor sees no location in the sheet or By owner; a member does; after sign out it is gone, verifies **AC-10, AC-11**.

## Build plan

Ordered as a tracer bullet: one real path from database to screen first, then each strand.

1. Migration (columns, constraints, grants, trigger), pgTAP tests, regenerated types, and seed locations for the local members, so existing browser tests do not stop at the new step, satisfies **AC-1**, **AC-2**, **AC-11**, **AC-14**
2. `src/lib/location/` (countries, states, validate, tidy, format) with tests, and the messages, satisfies **AC-1**, **AC-7**, **AC-12**
3. Thin thread: `LocationFields` (no GPS or suggestions yet), `saveLocation`, and the `/me` section, satisfies **AC-5**
4. Create account form and `signUpWithEmail`, satisfies **AC-2**
5. `/location` page, its guard in `authRedirect`, and the redirect from both sign in actions, satisfies **AC-3**, **AC-4**
6. `scripts/build-areas.mjs`, `areas.json`, suggestions, and `getUsedAreas()`, satisfies **AC-6**, **AC-7**
7. The "Use my location" button, satisfies **AC-8**, **AC-9**
8. Owner locations in By owner, the sheet modal, and the sheet page; clear the sheet cache on sign in and out, satisfies **AC-10**, **AC-11**
9. Privacy page text and the OpenStreetMap credit; browser checks at 360px and 1280px in both languages, satisfies **AC-12**, **AC-13**

## Consequences

**Positive**:
- Members can see who is near them, and the later filter has clean values to work with.
- No new service, bill, or secret.

**Negative / tradeoffs**:
- "Mandatory" is soft: closing the step, or signing up through the raw Supabase API, leaves it empty until the next sign in.
- GPS can pick a neighbouring town, and near Singapore it may pick Johor. The person has to check.
- Signed in readers of the sheet and By owner cost one extra database read.
- One more field group makes the create account form longer.

**Neutral**:
- The session is now read in the shelf and game sheet, which differs from the auth rule in `src/lib/auth/AGENTS.md`; update that note.
- The area list is OpenStreetMap data (ODbL licence), so the credit must stay.

## Follow-up

- [ ] Check `data/malaysia-areas.csv`. Watch for double spellings (such as "Batu Feringgi" and "Batu Ferringhi"), and thin states (Melaka has only 11).
- [ ] Your manual SQL for existing members should run before or after the migration; both are safe.
- [ ] The create account form does not suggest member typed areas, so visitors cannot learn them. Say if you want it to.
- [ ] Native reader check of the new Chinese text.
- [ ] Later spec (with feature 14): search games owned in a state or area, and index those columns then.

## References

**Project sources**:
- Spec 0010 (member accounts), spec 0015 (Google sign in), spec 0008 (game sheet), `src/lib/auth/AGENTS.md`, `src/lib/supabase/AGENTS.md`

**Practices and standards**:
- Collect the least personal data that does the job (town, not coordinates)
- Enforce privacy in the database, not only in the page

**Links**:
- BigDataCloud fair use policy: https://www.bigdatacloud.com/support/fair-use-policy-for-free-client-side-reverse-geocoding-api
- Geoapify pricing: https://geoapify.com/pricing
- Google Maps Platform pricing: https://developers.google.com/maps/billing-and-pricing/faq
- Nominatim usage policy: https://operations.osmfoundation.org/policies/nominatim/
