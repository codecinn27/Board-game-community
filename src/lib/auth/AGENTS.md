# Member accounts (auth)

## Overview

Sign in, registration, Google sign in (spec 0015), and the shared invite code gate (spec 0010, setting and roles in spec 0016). Supabase Auth holds the accounts; this folder holds the rules around it. The gate is soft: our pages enforce the invite code, Supabase sign up stays open underneath (accepted risk, spec 0010 Option 1).

## Key files

| File | Owns |
|---|---|
| [safe-next.ts](safe-next.ts) | `safeNext()` (the only way a `next` value reaches a redirect) and `localePath()` |
| [invite-pass.ts](invite-pass.ts) | Constant time code compare (capitals ignored), and the signed `invite_pass` cookie value (30 minutes, bound to the current code) |
| [roles.ts](roles.ts) | `Role` and `isAdminRole()`: admin or super admin |
| [invite-cookie.ts](invite-cookie.ts) | `hasInvitePass()`: reads the cookie on the server (keeps `Date.now()` out of components) |
| [guards.ts](guards.ts) | Pure `authRedirect()` and `sessionFromClaims()`: which auth page sends whom where |
| [session.ts](session.ts) | `updateSession()`: the `@supabase/ssr` refresh that `src/proxy.ts` chains on the intl response |
| [viewer.ts](viewer.ts) | `getViewer()`: guest or member from `getClaims()`; call only under `Suspense` |
| [turnstile.ts](turnstile.ts) | Server side Cloudflare check, used by `verifyInvite` only |
| [google.ts](google.ts) | Pure Google rules: nonce hash, `isInvitedAccount()`, the new member's name |
| [errors.ts](errors.ts) | Supabase error code to a message key; credential failures are always the one generic key |
| [validation.ts](validation.ts) | Display name, email, and password rules shared by actions and forms |
| [state.ts](state.ts) | `FormState`, what every form action returns |
| [actions-support.ts](actions-support.ts) | `localeOf`, `nextOf`, `authLink`, `goTo` for Server Actions |
| [password.ts](password.ts) | `changePassword()`, shared by `/me` and `/reset-password` |

Pages: `src/app/[locale]/{sign-in,forgot-password,reset-password,me,privacy}/`. Route: `src/app/auth/confirm/route.ts` (reset link) (unprefixed, the proxy matcher skips `auth`). Forms: `src/components/auth/`.

## Conventions

- Check the session with `getClaims()` or `getUser()`, never `getSession()`.
- Only the nav (`ShellHeader`, `ShellBottomBar`), the shelf's Add button (`AddGameButton`), and the auth pages read the session, each under `Suspense`; cached pages must not read cookies.
- `next` has no language prefix and goes through `safeNext()` at every use, not only where it is read.
- A Turnstile token works once. When Supabase also checks it (sign in, sign up, reset), do not call `verifyTurnstile` too; `verifyInvite` has no Supabase call, so it does. Forms remount the widget after each answer (`useAuthForm`).
- Role and status are never read from user editable metadata.
- `/sign-in`, `/forgot-password`, and `/reset-password` render inside `AuthScene` (`src/components/auth/auth-scene.tsx`); `/me` and `/privacy` keep `AuthColumn` (`auth-layout.tsx`). Scene colors are `--auth-*` tokens that exist only inside `.auth-scene` (`src/app/globals.css`), so scene components write no literal colors.
- The scene's look and motion rules (art, rockets in flight, tokens, `authSceneClass` as a plain string) live in the "Auth Dice Galaxy scene" section of [docs/design.md](../../../docs/design.md); change them there along with the code.
- Stagger scene animations with an inline `style={{ animationDelay }}`, never an `[animation-delay:…]` class: `motion-safe:animate-auth-*` emits the `animation` shorthand later and resets the class delay to 0 (the five exhaust puffs stacked into one this way).
- Google sign in: `signInWithGoogle` exchanges the token on a client that saves nothing, and calls `setSession` on the cookie client only after the gate. Member means an `email` identity or `app_metadata.invited` (written only by the admin client); never read it from `user_metadata`. Never delete an account that has either fact. Never log the token, nonce, email, or name.
- A Google refusal adds `via=google` ([via-google.ts](via-google.ts)); the invite form and `verifyInvite` carry it so create account shows only the Google button and a "use email" link. It is a display hint only: never let it affect the invite pass.
- Sign out shows a full screen shelf of game boxes while it runs (`src/components/auth/sign-out-button.tsx`, `useFormStatus`), so it must stay inside the `signOut` form.
- `NEXT_PUBLIC_GOOGLE_CLIENT_ID` empty turns Google off. The Google client must list each origin, so the button does not work on preview or LAN addresses. Browser checks stub Google's script (`e2e/google-sign-in.spec.ts`).

## The invite setting and roles (spec 0016)

- The code lives in `community_settings`, not in an environment variable. The gate reads it fresh with `getInviteSetting()` (`src/lib/supabase/community.ts`): `code`, `open` (null, no code needed), or `unknown` (always treated as closed; never delete an account in this state). Never cache or log the code, and never put it in a query string.
- Test for an admin with `isAdminRole()`, never `role === "admin"`. The super admin is set only by SQL or the dashboard.
- `/admin/community` (`src/components/community/`, pure rules in `src/lib/community/`) uses the member's own client, so the database functions decide who may read the code, change it, list members, or set roles.
- The join link carries the code after `#`; the invite form reads it once and removes it.
- `e2e/community.spec.ts` changes the shared code, so it runs only on request: `E2E_COMMUNITY=1 pnpm test:e2e community --workers=1` against the local stack.

## Gotchas

- The reset mail uses `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=recovery` (`supabase/templates/recovery.html`). The hosted project needs the same template, the redirect allowlist, and email confirmation turned off.
- `proxy.ts` does the guest and signed in redirects (AC-12); the `/me` page keeps its own backstop redirect.
- A reset link session is told apart by an `otp` entry in the token's `amr` claim.
- `getViewer()` awaits `connection()` before `getClaims()`. `getClaims()` reads the clock to check the token's expiry, and with Partial Prefetching the clock is off limits during the runtime prefetch (cookies are not).
- Local Supabase reads the Turnstile secret from `supabase/.env` (git ignored); `.env.example` lists the four new app variables.

## Related specs

- [0010 Member accounts](../../../docs/specs/0010-member-accounts/index.md)
- [0015 Google sign in](../../../docs/specs/0015-google-sign-in.md)
- [0016 Super admin: invite code and admin roles](../../../docs/specs/0016-super-admin-invite-roles/index.md)
- [0001 Stack and architecture](../../../docs/specs/0001-stack-architecture/index.md)
