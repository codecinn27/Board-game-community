# 0017. Move Add game from the nav to a floating button on the shelf

**Date**: 2026-12-01
**Status**: In Progress

## Summary

The Add button leaves the bottom bar and the desktop header. Signed in members get a round plus button that floats at the bottom right of the shelf page only, and it opens the same Add page as before. Nothing changes in the database or in who may add a game.

## Context

Add is a raised button in the middle of the phone bar and a filled button in the desktop header, so it shows on every page. You want the action to live where it makes sense, on the shelf, which is the list a new game joins. The bar then holds only places to go (pages), not actions.

The shelf page is cached and prerendered (built ahead of time), and only parts under `Suspense` may read the session (spec 0010, AC-8). Any member only control on the shelf must respect that.

## Requirements

**User stories**:
- As a member, I want an Add button on the shelf, within thumb reach, so that I can add a game while looking at what the group owns.
- As a visitor to any other page, I want a simple nav with only places to go.

**Acceptance criteria**:
- **AC-1**: Neither the phone bottom bar nor the desktop header shows Add, on any page, for any viewer. A guest sees Home, Shelf, Sign in. A member sees Home, Shelf, Me. An admin or super admin sees Home, Shelf, Review, Me.
- **AC-2**: On `/en/shelf` and `/zh/shelf`, every signed in member (any role, any status) sees a round plus button fixed at the bottom right, at phone and desktop width.
- **AC-3**: Pressing it opens `/{locale}/games/new` in the current language.
- **AC-4**: A guest sees no button on the shelf. No other page shows it.
- **AC-5**: The button shows on All games and By owner, and while the shelf is loading, empty, or in its error state.
- **AC-6**: It stays visible while scrolling. On a phone it sits above the bottom bar and the iPhone home indicator, and at the end of the page the last row of games can be scrolled fully clear of it, at both widths.
- **AC-7**: It is at least 44 by 44px, has the accessible name "Add game" (Chinese on `/zh`), shows a focus ring, comes before the games in keyboard order, and its press animation stops under reduced motion.
- **AC-8**: An open game sheet covers the button, so it cannot be pressed from behind the sheet.
- **AC-9**: The shelf's `h1` and games still prerender as before. Only the button waits for the session, with nothing shown while it waits.

**Out of scope**: the Add page itself, the game sheet's "I own this", and any permission change. A disabled member sees the button and the Add page shows its read only message, as today.

## Options considered

### Option 1: Floating button, bottom right

**Pros**: in thumb reach at any scroll position, one behaviour at every width.
**Cons**: covers part of the grid and needs extra space under it.

### Option 2: Button beside the "Shelf" title

**Pros**: covers nothing, simplest layout.
**Cons**: scrolls away and is hard to reach with one hand.

### Option 3: First tile in the grid

**Pros**: reads as part of the shelf.
**Cons**: takes a cover's space and has no natural place in By owner.

## Decision

**Chosen option**: Option 1: Floating button, bottom right.

The shelf page renders its own member only floating button, and `add` is removed from the nav config.

**Implementation skills**: `vercel-react-best-practices` (`vercel-labs/agent-skills`, `.claude/skills/vercel-react-best-practices/`)

## Rationale

The app is mobile first and the shelf grows long, so the action should not scroll away. You compared the three on a [mockup](https://claude.ai/artifact/7bh6WeVhivM3j8MpjVPRYw) and picked this one.

The button is a server component (rendered on the server, no extra browser code) under its own `Suspense`, beside the shelf list and not inside it. That way it never depends on the games loading (AC-5), and the cached page stays static (AC-9). `getViewer()` is already cached per request, so the nav and the button share one profile read. The runner up, a client component that reads the session in the browser, would ship auth code to every visitor.

## Feature design

**Data model sketch**: no change. No migration.

**API surface**: no new or changed endpoint or action. The button is a link to `/games/new`.

**New component**: `AddGameButton` in `src/components/shelf/add-game-button.tsx`, an async server component.
- Guest: renders nothing.
- Member: renders a `Link` (from `@/i18n/navigation`) plus an empty spacer.
- Link look: `fixed`, `size-14`, `rounded-full`, `bg-primary text-primary-foreground`, `shadow-md`, lucide `Plus` at `size-6` with `aria-hidden`, the shared focus ring, `motion-safe:active:scale-95`, `aria-label` from `shelf.add`.
- Position: `right-(--page-gutter)`; below `md`, `bottom-[calc(5rem+env(safe-area-inset-bottom))]` (64px bar plus 16px); from `md`, `bottom-8`.
- Layer: `z-30`, under the bottom bar and header (`z-40`) and the game sheet (`z-50`).
- Spacer: `aria-hidden`, `order-last h-16 w-full`. It adds room under the grid only when the button is there.

**Placement**: in `src/app/[locale]/shelf/page.tsx`, right after the `h1`, wrapped in `<Suspense fallback={null}>`, outside the `Suspense` that holds `ShelfLoader`.

**Value sourcing**:

| Action | Value produced / displayed | Source |
|---|---|---|
| Render the button | whether to show it | `getViewer().kind === "member"` (`src/lib/auth/viewer.ts`) |
| Render the button | accessible name | new message `shelf.add`: "Add game" / "添加游戏" |
| Press it | target address | `/games/new`; `Link` adds the current language |
| Render the nav | tabs per viewer | `visibleTabs()` over `navItems` without `add` |

**Key invariants**:
- The button is rendered only by the shelf page.
- The shelf page body never reads the session outside `Suspense`.
- Showing the button grants nothing. The proxy guard, the Add page, and the database rules still decide who may add.

**Security model**: unchanged. A guest who types `/games/new` is still sent to sign in.

**Critical test scenarios**:
- Member on a phone: no Add in the bar, button on the shelf, press it, land on `/en/games/new`, verifies **AC-1**, **AC-2**, **AC-3**
- Guest: no button on the shelf; member: none on Home or Me, verifies **AC-4**
- Empty shelf, error state, and `?view=owner`: button present, verifies **AC-5**
- Scrolled to the bottom at 360px and 1280px: the last card does not overlap the button, verifies **AC-6**
- Sheet open over the shelf: the button cannot be clicked, verifies **AC-8**

## Build plan

Ordered so members always have a way to add a game.

1. [x] Add `shelf.add` to `messages/en.json` and `messages/zh.json`, create `AddGameButton` with a test for guest and member (including a disabled one), and place it on the shelf page, satisfies **AC-2**, **AC-3**, **AC-4**, **AC-5**, **AC-7**, **AC-9**
2. [x] Remove the nav entry: the `add` item, the `add` key, and the `Plus` icon in `src/lib/app-shell/nav.ts`; the `raised` field there and in `shell-tabs.ts`; the `raised` and `action` variants in `nav-link.tsx`, `bottom-tab-bar.tsx`, and `site-header.tsx`; `shell.tabs.add` in both message files; the comment in `app-shell.tsx`. Update `nav.test.ts`, satisfies **AC-1**
3. [x] Update `/design` (the "raised Add" radius note and anything its previews expect) and `e2e/design-system.spec.ts` (test name, Add link check, member header order Home, Shelf, Me), satisfies **AC-1**
4. [x] Browser check for the button at 360px and 1280px: member and guest, scroll to the end, sheet open, `pnpm build` still prerenders the shelf, satisfies **AC-4**, **AC-6**, **AC-8**, **AC-9**
5. [x] Update the docs: `docs/design.md` (replace the raised Add rules with the shelf's floating button), root `AGENTS.md` (nav and shelf rules), and `src/lib/auth/AGENTS.md` (the shelf button now reads the session too), satisfies **AC-1**, **AC-2**

## Consequences

**Positive**:
- The nav holds only pages, and the bar has more room.
- Less nav code: the raised and action styles go.

**Negative / tradeoffs**:
- Adding from Home, Me, or Review now takes two taps (Shelf, then plus).
- A plus with no text is less obvious to a new member.
- The button covers part of a cover until you scroll.
- No tab is highlighted while on the Add page.

**Neutral**:
- This replaces the Add parts of spec 0004 (AC-7, raised Add) and spec 0013 (AC-1, "the Add tab"). Everything else in both stands.

## Follow-up

- [ ] Have a native reader check the Chinese label "添加游戏" (the pull request template asks for it).
- [ ] Check on a real iPhone that the button clears the home indicator.
