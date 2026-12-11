# 0022. Report an issue from a header menu (WhatsApp or email)

**Date**: 2026-12-11
**Status**: In Progress

## Update: 2026-12-12

- Built as designed (build plan steps 1 to 5). Status is now In Progress.
- `playwright.config.ts` sets stand in contact values when none are set.

## Summary

Every page gets a Report button in the header, beside the language menu. Tapping it opens a small menu with three choices: chat on WhatsApp, send an email, or copy the email address. WhatsApp and email open with a short starter message in the visitor's language that already holds the address of the page they were on. Nothing is stored by the app, and the bottom tab bar does not change.

## Context

Members and visitors have no way to tell you when something is broken, wrong, or missing. You want them to reach you directly on WhatsApp or by email (`codecinnpro@gmail.com`), the two channels you already read.

Forces that shaped the choice:

- **The nav holds places, not actions.** Spec 0017 moved Add out of the nav for this reason, and `docs/design.md` says "Tabs are places to go, never actions." Report opens another app, so it is an action.
- **The phone bar is already full.** Guests and members see 3 tabs, admins 4, and Top 200 (spec 0018) adds one more. Every extra tab narrows each tap target on a 360px phone.
- **A report is only useful with context.** "Something is broken" with no page means a back and forth before you can act.
- **Your WhatsApp number is personal.** It shows on the live site anyway (the link needs it), but it should not sit in the git history.

## Requirements

**User stories**:
- As a visitor or member who hit a problem, I want to message the admin in one or two taps, so that I can report it without hunting for contact details.
- As the admin, I want each report to tell me which page it came from, so that I can find and fix the problem without asking.

**Acceptance criteria**:
- **AC-1**: Every page's header shows a Report button between the nav links and the language menu, for guests, members, and admins. Below `md` it is a 44 by 44px icon button; from `md` up it shows the icon plus the word "Report". The bottom tab bar and `navItems` in `src/lib/app-shell/nav.ts` do not change. At 360px wide the header (brand, Report, language) has no sideways scroll.
- **AC-2**: The button opens a menu headed "Report an issue" with up to three items in this order: WhatsApp, Email, Copy email address. The button's accessible name is "Report an issue". Keyboard works as in the language menu (Enter or Space opens, arrow keys move, Escape closes and returns focus to the button). Every item is at least 44px tall.
- **AC-3**: WhatsApp opens `https://wa.me/<digits>?text=<message>` in a new tab (`target="_blank"`, `rel="noopener noreferrer"`). The message is in the page's language and holds the full address of the page where the menu was opened, including any query (for example shelf filters).
- **AC-4**: Email opens `mailto:<address>?subject=<subject>&body=<message>`, with the subject and the message (holding the page address) in the page's language. The item shows the address under its label.
- **AC-5**: Copy email address puts the address on the clipboard and announces "Email address copied" in a polite live region for 2 seconds. If the copy fails, it announces a message that includes the address so the person can type it.
- **AC-6**: The contact values come from `REPORT_WHATSAPP` and `REPORT_EMAIL`. An empty or invalid `REPORT_WHATSAPP` hides the WhatsApp item. An empty or invalid `REPORT_EMAIL` hides Email and Copy. If both are missing the Report button does not render at all. A missing or invalid value never throws; the page renders as normal.
- **AC-7**: All new text (button label, short label, menu heading, item labels and hints, starter message, email subject, copy messages) is in `messages/en.json` and `messages/zh.json` under the same keys, and `src/i18n/messages.test.ts` passes.
- **AC-8**: The app sends and stores nothing when someone reports: no request to the server, no database row, no log line. The privacy note (`/privacy`) gains one line in both languages saying a report goes to the admin by WhatsApp or email, outside the app.
- **AC-9**: `/design` shows the header with the Report button. `docs/design.md` documents it in the App shell section. A Playwright check at 360px and 1280px opens the menu, sees the heading and the Email and Copy items, and checks the Email link's address and that its body holds the page address.

## Options considered

The canvas with A, B, and C: [Report an issue: 3 options](https://claude.ai/artifact/KG7wELEH2dp2wYC4EHPWgA), saved as [docs/design/report-issue/Report an issue 3 options.html](../design/report-issue/Report%20an%20issue%203%20options.html).

### Option A: Header button with a menu

A report icon in the header on every page opens a dropdown (a small menu that hangs from the button) with the contact choices.

**Pros**: keeps tabs for places; no change to the phone bar; works on every page for every viewer; the menu opens on the current page, so the page address is right there.
**Cons**: on phones it is an icon without a word, so it is less obvious than a labeled tab.

### Option B: Report tab that opens a `/report` page

A new tab goes to a page with two big buttons and a short "what helps" note.

**Pros**: the most visible; keeps the "tabs are pages" rule; room to explain.
**Cons**: the phone bar grows to 4 to 6 tabs; the person has left the page with the problem, so the page address must be carried along in the link; one more page to translate, prerender, and test.

### Option C: Report tab that opens a sheet

A tab shaped button that slides up the choices without leaving the page.

**Pros**: labeled and visible; keeps the page address.
**Cons**: an action dressed as a tab, which breaks the rule spec 0017 set; still grows the phone bar.

### Option D: An in app report form stored in the database

A form that saves reports to a table for an admin page.

**Pros**: reports in one place, with history.
**Cons**: a table, RLS (row level security, the database's per row access rules), spam handling, and an admin page, for a small community that already talks on WhatsApp. You asked for WhatsApp and email.

## Decision

**Chosen option**: Option A: Header button with a menu.

A Report button in `SiteHeader` opens a dropdown with WhatsApp, Email, and Copy email address, each carrying a starter message with the current page address; contact values come from optional server env vars.

**Implementation skills**: `shadcn` (`shadcn-ui/ui`, `.claude/skills/shadcn/`) · `playwright-cli` (`microsoft/playwright-cli`, `.claude/skills/playwright-cli/`)

## Rationale

Report is an action, and the nav rule from spec 0017 exists so the phone bar stays a short list of places with wide tap targets. Option A is the only choice that adds no tab, which matters more as Top 200 arrives. The header is already on every page for every viewer, and the language menu sets the pattern: an icon button with a dropdown, built from the same shadcn `DropdownMenu`.

Opening the menu on the page itself means the starter message can hold the exact address with no extra plumbing. That answers the "which page?" question before you have to ask. The visibility worry with an icon on phones is reduced by the "Report" word on desktop and a clear accessible name; if people still miss it, Option B can be added later without undoing A.

Optional env vars follow the Google sign in precedent in `.env.example` (leave empty to turn it off). Your number stays out of git, and a missing value hides an item rather than breaking every page.

## Feature design

**Data model sketch**: none. No table, column, or migration. Contact values live in env vars; the page address is read in the browser.

**State transitions**: menu closed → open (button or keyboard) → closed (item chosen, Escape, click outside). Copy adds a 2 second "copied" message.

**API surface** (no endpoint; one server read and one client component):

| Piece | Kind | Key inputs | Key outputs | Auth | Key errors |
|---|---|---|---|---|---|
| `reportContact(whatsapp, email)` in `src/lib/report/contact.ts` | pure function, called in `SiteHeader` (server) | raw `process.env.REPORT_WHATSAPP`, `process.env.REPORT_EMAIL` (written out, so Next sees them) | `{ whatsapp: string \| null, email: string \| null }`, or `null` when both are missing | none | invalid value → that field `null`, never throws |
| `reportLinks({ contact, pageUrl, message, subject })` in `src/lib/report/contact.ts` | pure function, called in the browser | contact from above, page address, translated message and subject | `{ whatsapp: string \| null, email: string \| null }` hrefs | none | none (encodes every part with `encodeURIComponent`) |
| `ReportMenu` in `src/components/app-shell/report-menu.tsx` | client component | `contact` prop from `SiteHeader` | the button and menu | none (public) | clipboard failure → fallback message (AC-5) |

**Value sourcing**:

| Action | Value produced / displayed | Source |
|---|---|---|
| Render button | whether it shows | `reportContact(...)` is not `null` (AC-6) |
| Render button | accessible name, short label | `shell.report.label` ("Report an issue"), `shell.report.short` ("Report") |
| Menu | heading, item labels, item hints | `shell.report.heading`, `.whatsapp`, `.whatsappHint` ("Chat with the admin"), `.email`, `.copy` |
| Email item | address shown under the label | `contact.email` |
| WhatsApp link | phone digits | `REPORT_WHATSAPP`, normalized: strip spaces, `+`, `-`, `(`, `)`; valid only if 8 to 15 digits remain (international form without `+`, for example `60123456789`) |
| WhatsApp and email links | page address | `window.location.href`, read when the menu opens (in `onOpenChange`), as `LanguageMenu` reads `window.location` at the moment of the event; no `usePathname`, so no `Suspense` needed |
| WhatsApp and email links | starter message | `shell.report.message` with `{url}`, for example "Hi, I found an issue on Game Shelf. Page: {url}"; read in the browser with `useTranslations`, since `shell.report` is added to the picked namespaces of the root `IntlClientProvider` in `src/app/[locale]/layout.tsx` |
| Email link | subject | `shell.report.subject`, "Game Shelf: issue report" |
| Email link | address | `contact.email`, valid only if it matches `^[^\s@]+@[^\s@]+\.[^\s@]+$` |
| Language of all text | locale | the `[locale]` segment, through next-intl (spec 0005) |
| Copy | clipboard text | `contact.email` |
| Copy | live message | `shell.report.copied`, `shell.report.copyFailed` (with `{email}`) |

**Key invariants**:
- Report never appears in `navItems`; the tab count and the two tab rule are untouched.
- The app makes no network request and writes nothing when someone reports.
- Every part of a built link is URL encoded; the page address is never put into a link unencoded.
- `reportContact` never throws; it is not `requireEnv`, because a missing contact must hide the button, not break the site.

**Security model**: public, no sign in needed. The WhatsApp number and email are public by design (they are in the links); env vars keep them out of git. The new tab uses `rel="noopener noreferrer"`. No personal data is collected by the app; what the person writes goes straight to WhatsApp or their mail app. Nothing to rate limit, since there is no server endpoint.

**Configuration required**:
- `REPORT_WHATSAPP`: your WhatsApp number in international form, digits only (for example `60123456789`). Server only, optional; empty hides the WhatsApp item.
- `REPORT_EMAIL`: the address reports go to, `codecinnpro@gmail.com`. Server only, optional; empty hides Email and Copy.
- Set both in `.env.local` and in Vercel (Production and Preview). Add both, empty, to `.env.example` with a one line comment naming this spec. A change on Vercel needs a redeploy, since the header is built ahead of time.

**Critical test scenarios**:
- Happy path: with both env values set, open the menu on `/en/shelf?q=cat`, check the WhatsApp href is `https://wa.me/<digits>?text=` plus the encoded English message holding that full address, and the Email href holds the address, subject, and body; verifies **AC-2**, **AC-3**, **AC-4**.
- Language: the same on `/zh/shelf` gives the Chinese message and subject; verifies **AC-7**.
- Config: `reportContact` with `""`, `"abc"`, `"+60 12-345 6789"`, `"123"`, and a bad email returns the right `null` fields and `null` overall when both fail; verifies **AC-6**.
- Copy failure: a rejected `navigator.clipboard.writeText` shows the fallback message with the address; verifies **AC-5**.
- Width: at 360px the header has no sideways scroll and the button is 44 by 44px; verifies **AC-1**.

## Build plan

Tracer Bullet: a thin thread from env value to a working Email link first, then thicken.

1. `src/lib/report/contact.ts` with `reportContact` and `reportLinks`, plus `contact.test.ts` covering normalization, invalid values, and encoding, satisfies **AC-3**, **AC-4**, **AC-6**.
2. Thin thread: `shell.report` messages in English and Chinese; add `shell.report` to the root `IntlClientProvider` pick; `ReportMenu` with the trigger and the Email item only; `SiteHeader` calls `reportContact` and renders `ReportMenu` between the nav and `LanguageMenu`, satisfies **AC-1**, **AC-2**, **AC-4**, **AC-7**.
3. The rest of the menu: WhatsApp item opening a new tab, Copy item with a polite live region (follow `ShareProvider` in `src/components/game-sheet/share-button.tsx`), the "Report" word from `md` up, hidden items and hidden button per AC-6, satisfies **AC-2**, **AC-3**, **AC-5**, **AC-6**.
4. Config and wording: both env vars in `.env.example`; the privacy line in both languages, satisfies **AC-6**, **AC-8**.
5. Show and check: the Report button in the `/design` header preview; an App shell bullet in `docs/design.md`; a Playwright spec at 360px and 1280px, satisfies **AC-1**, **AC-9**.

## Consequences

**Positive**:
- People can report a problem from any page in two taps, and each report names its page.
- No database, endpoint, or admin page to run.
- The phone bar stays at 3 or 4 tabs.

**Negative / tradeoffs**:
- On phones the button is an icon only; some people will not notice it.
- Reports land in your personal WhatsApp and inbox, mixed with other messages, with no list or status tracking.
- Your WhatsApp number is visible to anyone who opens the menu.
- Changing a contact value on Vercel needs a redeploy.
- The header gains a third control on phones, which leaves less room for anything added there later.

**Neutral**:
- A new optional env pattern next to Google sign in: read through a parsing function that returns `null`, not through `requireEnv`.
- Chinese text needs a native reader check in the PR (the PR template asks for it).

## Follow-up

- [ ] Set `REPORT_WHATSAPP` and `REPORT_EMAIL` in `.env.local` and in Vercel before the build is checked by hand.
- [ ] `/sync`: note in root `AGENTS.md` that optional contact env vars are read through `reportContact`, not `requireEnv`, and that Report lives in the header, not in `navItems`.
- [ ] If reports get missed or pile up, revisit Option B (a labeled tab) or Option D (stored reports).
