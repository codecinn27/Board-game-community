# Verify: Super admin, invite code and admin roles · spec 0016 · updated 2026-11-30
_Steps derived from spec 0016 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

Local setup: sign in as a seeded member, then make that account the super admin in SQL:
`update public.profiles set role = 'super_admin' where id = (select id from auth.users where email = 'mei@example.com');`

## UI / manual
- [ ] As the super admin, open `/en/me`, follow the community link, see the current code, and see the Review tab → AC-2, AC-3
- [ ] As a guest, a member, and a disabled admin, open `/en/admin/community` → not found page, and no link on `/me` → AC-3
- [ ] As an admin, open the page → code, Copy code, Copy join link; no change form and no member list → AC-3, AC-4
- [ ] Press Copy code, then Copy join link → "Copied", and the clipboard holds the code, then the link → AC-4
- [ ] Copy the join link while on `/zh` → the link starts with `/zh/` and the configured site address → AC-5
- [ ] Open the join link in a private window → the code is filled in, `#invite=...` leaves the address bar, the security check and Continue are still needed → AC-5
- [ ] Press Generate → a 10 character code fills the field with no `0 o 1 l i`; the shown code does not change until Save → AC-6
- [ ] Try to save 5 characters and 65 characters → refused with a message → AC-6
- [ ] Save a new code, then enter it with different capitals → accepted; the old code → refused → AC-6, AC-7
- [ ] Pass the invite step, change the code in another window, then submit the register form → "Enter the invite code before you register" → AC-7
- [ ] Remove the code, confirm → the page warns that joining is open; create account shows the form and Google with no invite step → AC-8
- [ ] While open, join with a real new Google account → joins with no code → AC-8
- [ ] While open, register an account, set a code again, sign in with that account → still a member → AC-9
- [ ] Delete the settings row on the local database → create account shows an error and no form; an existing member can still sign in. Put it back with `insert into public.community_settings (id, invite_code) values (true, 'local-invite-code-1234');` → AC-10
- [ ] As the super admin, search members by part of a name and part of an email, with capitals mixed → matching rows show name, email, role, disabled badge → AC-11
- [ ] With more than 50 members, press Show more → 50 more rows → AC-11
- [ ] Make a member an admin and confirm → their next page load shows the Review tab; Remove admin → it goes → AC-12
- [ ] A disabled account's button is off; your own row has no button → AC-12
- [ ] Open `/zh/admin/community` and `/en/admin/community` at 360px → no sideways scroll; `/privacy` mentions that the super admin sees email addresses → AC-15

## Commands
- [ ] `supabase test db` → `12_super_admin.test.sql` passes (40 checks) → AC-1, AC-2, AC-12, AC-13
- [ ] `pnpm test` → all pass → AC-6 to AC-10
- [ ] `E2E_COMMUNITY=1 pnpm test:e2e community --workers=1` against the local stack → passes → AC-3 to AC-8, AC-11, AC-12
- [ ] Search the code for `INVITE_CODE` → only the browser test override `E2E_INVITE_CODE` remains → AC-14

## Value sourcing
- [ ] Community page code: change it in SQL, reload → the new value shows (read live by `get_invite_code()`) → AC-4
- [ ] Sections shown: change your role to `admin` in SQL, reload → change form and member list disappear → AC-3
- [ ] Join link site address: on the live site the copied link uses the production address, not localhost → AC-5
- [ ] Join link language: copy from `/en` and from `/zh` → the link follows the page → AC-5
- [ ] Join link code: save a new code, copy again → the link carries the new code → AC-5
- [ ] Generate: press it twice → two different codes → AC-6
- [ ] Member list: change a display name and a status in SQL, reload → the row follows → AC-11
- [ ] Member email: each row shows the address the account signs in with → AC-11
- [ ] Search and page: open `?shown=10` and `?shown=9999` → 50 rows at least, 500 at most → AC-11
- [ ] Join state: set the code to null in SQL → the next create account page is open, with no redeploy → AC-8
- [ ] Invite pass: keep a pass, change the code → the pass no longer works → AC-7
- [ ] Role actions: call `set_member_role` from the browser as an admin → refused → AC-13
- [ ] Invite form prefill: open `/en/sign-in?mode=register#invite=abc%20123` → the field holds `abc 123` → AC-5

## Release (real project)
- [ ] `supabase db push` → three new migrations applied → AC-1
- [ ] In the SQL editor, make yourself super admin, then set a code in the same session so joining is never open on the live site → AC-1, AC-10
- [ ] Deploy, check `/admin/community`, then delete `INVITE_CODE` in Vercel → AC-14

## Acceptance-criteria coverage
- AC-1 to AC-15 each have at least one step above (AC-1: commands and release; AC-13: commands and role actions).
