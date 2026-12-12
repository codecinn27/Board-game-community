# 0016. Super admin: invite code and admin roles

**Date**: 2026-11-30
**Status**: Accepted

## Update: 2026-12-12

- Deleting a game is now the super admin's alone (spec 0013 amendment, AC-32 to AC-38): a Delete button on the Review page, and the database policy narrowed from admins to the super admin. AC-2 is changed to match.

## Summary

One person, the super admin, can change or remove the invite code and choose who is an admin, from a page in the app. The code moves from a Vercel setting into the database, so changing it needs no redeploy. Removing the code opens joining to everyone. Admins can see and share the code, but cannot change it.

## Requirements

**User stories**:
- As the super admin, I want to change or remove the invite code whenever I like, so that I control who can join.
- As the super admin, I want to make members admins and remove that again, so that others can help review games.
- As an admin, I want to see and share the code, so that I can invite people.
- As an invited person, I want a link that fills in the code, so that joining is easy.

**Acceptance criteria**:
- **AC-1**: The super admin is set or changed only in Supabase (SQL or the dashboard). At most one account holds the role. Nothing in the app can give or take it.
- **AC-2**: The super admin can do everything an admin can (Review tab, review and edit games, delete comments). Deleting a game is the super admin's alone, from the Review page (spec 0013 AC-32 to AC-38, added 2026-12-12).
- **AC-3**: Admins and the super admin reach `/admin/community` from a link on `/me`. Guests, members, and disabled accounts cannot see the page, the link, or the code.
- **AC-4**: The page shows the current code with a Copy code and a Copy join link button, or says "Open to everyone" when there is no code.
- **AC-5**: A join link opens the invite code step with the code already filled in. The person still passes the security check and presses Continue.
- **AC-6**: Only the super admin can set a code, typed or generated. It is 6 to 64 characters after trimming spaces, and capital letters do not matter when someone enters it.
- **AC-7**: When the code changes, the old code is refused and every invite pass made with it stops working at once.
- **AC-8**: The super admin can remove the code after confirming. Joining is then open: create account goes straight to the form with Google underneath, a new Google person joins without a code, and the community page shows an "Open to everyone" warning.
- **AC-9**: Changing or removing the code never affects accounts that already exist. People who joined while it was open stay members after a code is set again.
- **AC-10**: Right after release no code is set, so joining is open. If the code setting cannot be read, joining is refused with an error, and existing members can still sign in.
- **AC-11**: Only the super admin sees the member list: display name, email, role, and whether the account is disabled, with search and 50 per page.
- **AC-12**: Only the super admin can make a member an admin or remove it, each after confirming. It takes effect on that person's next request. A disabled account cannot be made an admin. The super admin's own row has no buttons.
- **AC-13**: The database itself enforces these rules, so calling Supabase directly cannot bypass them. An admin cannot disable the super admin.
- **AC-14**: The `INVITE_CODE` environment variable is no longer used.
- **AC-15**: All new text is in `en.json` and `zh.json`, the new screens have no sideways scroll at 360px, and the privacy note says the super admin can see members' email addresses.

## Decision

**Chosen option**: Option 1: the code and the roles live in the database, with a third role value.

Store the invite code in a one row table, add `super_admin` to the existing role field, and let database functions enforce who may read or change what.

**Implementation skills**: `supabase` (`supabase/agent-skills`, `.claude/skills/supabase/`) · `supabase-postgres-best-practices` (`supabase/agent-skills`, `.claude/skills/supabase-postgres-best-practices/`) · `shadcn` (`shadcn-ui/ui`, `.claude/skills/shadcn/`) · `vercel-react-best-practices` (`vercel-labs/agent-skills`, `.claude/skills/vercel-react-best-practices/`)

## Feature design

### Data model

Two migrations at least, because Postgres cannot use a new enum value (an item in a fixed list of choices) in the same transaction that adds it.

1. `alter type public.member_role add value 'super_admin';` alone in its own file.
2. Everything else:

| Object | Definition |
|---|---|
| `private.is_admin()` | replaced: role in (`admin`, `super_admin`) and status `active` |
| `private.is_super_admin()` | new: role `super_admin` and status `active` |
| Index | unique partial index on `profiles (role) where role = 'super_admin'` |
| `public.community_settings` | `id boolean` primary key, default `true`, check `id` · `invite_code text` null, check: null, or equal to its trimmed self with 6 to 64 characters |
| Seed row | the migration inserts the single row with `invite_code` null (open) |
| Access | row level security on, no policies. Revoke all from `anon`, `authenticated`, `service_role`, then grant `select` to `service_role` only |

`supabase/seed.sql` (local only) sets the code to `local-invite-code-1234`, which the browser tests already use.

No history table (your choice). Existing profiles keep their role.

**Meaning of the setting** (one place, `getInviteSetting()` in `src/lib/supabase/community.ts`, secret key, never cached):

| What the read finds | State |
|---|---|
| Row with a code | `code` |
| Row with null | `open` |
| No row, or any error | `unknown`, treated as closed |

### Database functions

All are `security definer` (they run with the owner's rights) with `search_path = ''`, check the caller first, and have `execute` revoked from `public` and `anon`, granted to `authenticated`.

| Function | Who | Does | Errors |
|---|---|---|---|
| `get_invite_code()` | admin or super admin | returns the code or null; raises if the row is missing | `42501`, `P0002` |
| `set_invite_code(new_code text)` | super admin | trims, saves; null removes | `42501`, `22023` bad length, `P0002` |
| `list_members(search text, page_offset int)` | super admin | `id`, `display_name`, `email`, `role`, `status`, `created_at`, `total`; 50 rows, ordered by display name then id; search matches display name or email, with `%` and `_` treated as plain text | `42501` |
| `set_member_role(target uuid, new_role member_role)` | super admin | sets `member` or `admin` | `42501` (not super admin, self, target is super admin, or role `super_admin`), `22023` (promoting a disabled account), `P0002` |
| `admin_set_member_status` (changed) | admin | as before, but refuses a target who is the super admin | `42501` |

The existing guard trigger already blocks any direct role change by a signed in user. SQL, the dashboard, and these functions pass it.

### Server actions and pages

| Surface | Inputs | Output | Auth |
|---|---|---|---|
| `/[locale]/admin/community` | `q`, `shown` query values | page | admin or super admin; anyone else is treated as `/admin/review` treats them |
| `saveInviteCode` (`admin/community/actions.ts`) | `code`, `locale` | `ok`, `invalid`, `forbidden`, `error` | super admin (database check) |
| `removeInviteCode` | `locale` | `ok`, `forbidden`, `error` | super admin |
| `setMemberRole` | `memberId`, `role` (`member` or `admin`), `locale` | `ok`, `forbidden`, `notFound`, `disabled`, `error` | super admin |
| `verifyInvite` (changed) | as today | redirect, or `inviteWrong`, `captcha`, `generic` | public |
| `signUpWithEmail` (changed) | as today | as today | public |
| `signInWithGoogle` (changed) | as today | as today | public |

The actions use the signed in member's Supabase client, never the secret key, so the database decides.

**Joining rules** (every check reads the setting fresh):

| State | `verifyInvite` | `signUpWithEmail` | New Google person | Create account page |
|---|---|---|---|---|
| `code` | match gives a pass | needs a valid pass | needs a valid pass, else refused and removed as in spec 0015 | invite step, then form |
| `open` | redirects to the form | no pass needed | marked `invited`, joins | form with Google, no invite step |
| `unknown` | `generic` | `generic` | `generic`, sign out the unsaved session, **do not delete** the account | error notice, no form |

Members who already exist skip all of this, as today.

**Invite pass**: `signInvitePass` and `verifyInvitePass` take the current code and include it (trimmed, lower case) in the signed text. A changed or removed code makes old signatures fail, so nothing needs to be stored or cleared. `inviteCodeMatches` also compares trimmed, lower case text, still in constant time.

**Google only view** (spec 0015, AC-15): shows only in state `code`.

**Roles in the app**: `ViewerState.role` gains `super_admin`. Every place that tests for `admin` also accepts `super_admin`: `viewer.ts`, `member-check.ts` (add `checkSuperAdmin` if needed), `nav.ts` (`navViewer`), `review-loader.tsx`. Regenerate `database.types.ts`.

### Screen: `/admin/community`

Same shell and states as `/admin/review` (loading skeleton, error), built to `docs/design.md`, mobile first.

1. **Invite code** (admin and super admin): the code in large text, Copy code, Copy join link. When open, a clear warning that anyone can join. Buttons confirm with a short "Copied" message.
2. **Change code** (super admin): a text field, a Generate button (10 characters made in the browser with `crypto.getRandomValues`, lower case letters and digits, without `0 o 1 l i`), Save, and Remove code with a confirm dialog that says joining becomes open to everyone. Generate fills the field only; nothing changes until Save.
3. **Members** (super admin): search box, rows with display name, email, role badge, disabled badge, and Make admin or Remove admin with a confirm dialog naming the person. "Show more" adds 50. Empty search result says so. Disabled accounts show the button disabled.

**Join link**: `<site URL>/<locale>/sign-in?mode=register#invite=<encoded code>`. The code sits after `#`, so browsers do not send it to the server or its logs. The invite form reads it once, fills the field, and removes it from the address bar.

**Privacy and messages**: a new `admin.community` namespace, the `/me` link, an error for the `unknown` state, and one privacy note line.

### Value sourcing

| Action | Value | Source |
|---|---|---|
| Community page | current code or open | `get_invite_code()` |
| Community page | which sections show | viewer's `profiles.role` and `status` |
| Join link | site address | `siteUrl()` |
| Join link | language | the page locale of the person copying |
| Join link | code | `get_invite_code()` |
| Generate | random code | browser `crypto.getRandomValues`, 10 characters |
| Member list | name, role, status, joined | `profiles` |
| Member list | email | `auth.users.email`, inside `list_members` |
| Member list | search and page | `q` and `shown` query values; `shown` clamped to 50 to 500 |
| Join checks | state and code | `getInviteSetting()` |
| Join checks | has a pass | `invite_pass` cookie checked against the current code |
| Role actions | caller | Supabase session; checked by `private.is_super_admin()` |
| Invite form | prefilled code | URL fragment `#invite=` |

### Key invariants

- At most one `super_admin`, never assigned or removed by the app.
- A read that fails is never treated as open.
- Browsers never read `community_settings` directly; guests never receive the code from the server.
- The code is never logged, never cached, and never put in a query string.
- Role changes go only through `set_member_role` or Supabase itself.

### Security model

| Who | May |
|---|---|
| Guest and member | nothing new |
| Admin | read the code |
| Super admin | read and change the code, list members with email, change admin roles |
| Disabled admin or super admin | nothing |

Accepted risks: the invite gate stays soft (spec 0010), so someone calling Supabase directly can still sign up while a code is set. While open, a Google join has no bot check (spec 0015). Personal data: member emails become visible to the one super admin.

### Configuration required

- `INVITE_CODE`: removed from `.env.example`, `.env.local`, `.env.e2e`, and Vercel.
- `INVITE_COOKIE_SECRET`: unchanged.

**Release order**:
1. `supabase db push`.
2. In the SQL editor, make yourself super admin: `update public.profiles set role = 'super_admin' where id = (select id from auth.users where email = '<your email>');`
3. Recommended: set a code in the same session so joining is never open on the live site: `update public.community_settings set invite_code = '<code>';`
4. Deploy, check `/admin/community`, then delete `INVITE_CODE` in Vercel.

To move the super admin role later, set the old account to `admin` or `member` first, then the new one.

### Critical test scenarios

- Database (pgTAP): second super admin refused; admin cannot set the code, list members, or set roles; member cannot read the code or the table; admin cannot disable the super admin; disabled admin loses access, verifies **AC-1, 11 to 13**.
- Super admin passes `is_admin()` and sees the Review tab, verifies **AC-2**.
- Gate (Vitest): each row of the joining rules table; a pass signed with the old code fails; capitals ignored, verifies **AC-6 to 10**.
- Page (Vitest and Playwright): guest and member cannot open it; admin sees code and copy buttons only; super admin changes the code, the old one is refused, then removes it and registration is open, verifies **AC-3, 4, 6 to 8**.
- Join link fills the field and clears the address bar, verifies **AC-5**.
- Promote then demote: the Review tab appears and disappears for that account, verifies **AC-12**.
- Both languages at 360px, verifies **AC-15**.

## Build plan

Tracer Bullet (one thin thread through every layer, then thicken).

1. Migrations for the new role value, `is_admin`, `is_super_admin`, the index, `community_settings`, `get_invite_code`, `set_invite_code`; local seed code; pgTAP; regenerate types, satisfies **AC-1, 2, 13**.
2. Thread: app accepts `super_admin` everywhere `admin` is accepted; `/admin/community` shows the code; `/me` link; join checks read the database in place of `INVITE_CODE`, satisfies **AC-2 to 4, 10, 14**.
3. Super admin changes and removes the code; pass bound to the code; open and unknown states on the sign in page and in all three actions, satisfies **AC-6 to 10**.
4. Join link: copy button and invite form prefill, satisfies **AC-4, 5**.
5. Members: migration for `list_members`, `set_member_role`, and the super admin protection in `admin_set_member_status`; pgTAP; list, search, paging, confirm dialogs, satisfies **AC-11 to 13**.
6. Words, privacy note, browser tests, auth and supabase `AGENTS.md`, `.env.example`, release steps checked, satisfies **AC-14, 15**.

## Consequences

**Positive**:
- Change who can join in seconds, with no redeploy.
- Others can help review without you touching SQL.

**Negative / tradeoffs**:
- Between step 1 and setting a code, the live site is open once deployed. Release step 3 closes that.
- While open, anyone can join and add games that show at once. You asked to leave the disable button for later, so blocking a stranger means using the Supabase dashboard.
- No history of who changed the code or roles.
- The code is stored as readable text, because admins must see it.
- Joining now depends on one more database read.

**Neutral**:
- Changes spec 0002 AC-6 (roles are no longer changed only by SQL), spec 0010 (the code is no longer an environment variable), and spec 0015 (the gate follows the new setting).

## Follow-up

- [ ] Run the release steps above on the real project.
- [ ] Check the Terms of Service and privacy wording still read right when joining is open.
- [ ] Native reader check of the new Chinese text.
- [ ] Later: a Disable button for members (stays with feature 19, Admin tools).
- [ ] Later: decide if open joining needs a bot check on the Google path.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).
