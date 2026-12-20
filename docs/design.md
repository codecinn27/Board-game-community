---
name: Game Shelf
source: spec 0004 (docs/specs/0004-design-system-mobile-ui/index.md)
tokens: src/app/globals.css
preview: /design (local dev and Vercel previews only)
---

# Game Shelf design system

**Character**: a warm tabletop. Cream and wood tones, a terracotta accent, rounded and friendly controls, built for one thumb on a phone first and stretched to a desktop second. It should feel like a well loved game shelf in a friend's living room, not a SaaS dashboard.

The token **values** live in [`src/app/globals.css`](../src/app/globals.css) and nowhere else. This file holds the rules for using them. The `/design` page shows everything rendered.

## Build mandate

- Design for a 360px phone first, then add `sm`, `md`, `lg`.
- Use tokens only. No literal color, radius, or font value in a component; use the Tailwind classes mapped to tokens (`bg-card`, `text-muted-foreground`, `rounded-xl`).
- Every interactive control is at least 44 by 44px (`min-h-11 min-w-11`, reached with padding).
- Every control shows a focus ring on keyboard focus: `focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background`.
- All user facing text goes through next-intl (`messages/en.json`, `messages/zh.json`, same keys in both).
- Every screen ships its empty, loading, and error states (see *State blocks*).

## Visual reference

Mobile reference: **Overboard, Board game manager** ([App Store](https://apps.apple.com/us/app/overboard-board-game-manager/id1662351733)). We borrow patterns, never assets:

- **Cover art leads.** A game's detail view opens with its cover at the top; the interface stays quiet around it.
- **One glance stats.** Three equal columns: a small uppercase label over a big number.
- **Floating dock.** The detail view's actions float in a blurred pill near the bottom, in thumb reach.
- **The cover sets the color.** The game detail sheet takes its whole theme from its cover (see *Game detail sheet*).

Not borrowed: the Overboard name, logo, icons, screenshots, or BGG data fields (year, rank, weight). Our brand (`Dices` mark, terracotta, Game Shelf) stays. The five explored sheet designs live on the [Game Detail Sheet canvas](https://claude.ai/artifact/PBVkW9skcPLVmEjDbS8Bog); Design 5, Cover Tint, is the one we build.

## Color tokens

The site is always light: tokens sit in `:root` with `color-scheme: light`, and there is no dark theme, no toggle, and no device setting follow. The `dark:` Tailwind variant is redefined to match only a `.dark` class that nothing sets, so `dark:` classes from shadcn never apply.

| Token | Role |
|---|---|
| `background` / `foreground` | page and body text (cream / warm charcoal) |
| `card`, `popover` (+ `-foreground`) | cards, sheets, menus, the bottom bar |
| `primary` / `primary-foreground` | terracotta: main buttons, active tab, links, the shelf's Add button |
| `secondary` / `secondary-foreground` | sand: quiet buttons, chips |
| `muted` / `muted-foreground` | skeletons and subtle fills / secondary text and stats |
| `accent` / `accent-foreground` | hover and pressed surfaces |
| `destructive` | delete actions and error text |
| `border` | decorative dividers and card outlines only (not a contrast pair) |
| `input` | form field borders (3:1 or better) |
| `ring` | focus ring, same as `primary` |
| `cover-1` to `cover-6` | coverless game tiles: terracotta, mustard, sage, teal, plum, sand. Use `bg-cover-N` with `text-foreground` |

**Contrast is enforced by a test.** [`src/lib/design/contrast.test.ts`](../src/lib/design/contrast.test.ts) reads `globals.css` and checks every text pair at WCAG 2.2 AA (4.5:1 text; 3:1 for `input` and `ring`) in both modes. If you change or add a token used for text, add its pair there. `pnpm test` fails on any miss.

**Browser chrome color**: `viewport.themeColor` uses the hex values in [`src/lib/design/theme-color.ts`](../src/lib/design/theme-color.ts), which mirror `--background`. If you change `--background`, update the hex too (the test checks they agree).

## Typography

- Font stack (`--font-sans`): Geist for Latin, then the device's own Chinese font (PingFang SC, Hiragino Sans GB, Microsoft YaHei, Noto Sans CJK SC). No Chinese web font is ever downloaded.
- Body is 16px with line height 1.6 (also stops iOS zooming into inputs). Headings use line height 1.25.

| Use | Classes |
|---|---|
| Page title (one `h1` per page) | `text-2xl font-semibold md:text-3xl` |
| Section title | `text-lg font-semibold` |
| Body | `text-base` |
| Meta and stats | `text-sm text-muted-foreground` |
| Badges only | `text-xs` (12px is the floor) |

Numbers in stats and scores use `tabular-nums`.

## Spacing and layout

- Tailwind's 4px scale. Page gutter `px-4`, `md:px-6`. Between sections `gap-6`; inside cards `gap-2`.
- Breakpoints: Tailwind defaults (`sm` 640, `md` 768, `lg` 1024). The phone layout is everything below `md`.
- Content container: `mx-auto w-full max-w-screen-2xl` (the app shell's `<main>` already applies it). Forms and long text: `max-w-xl`.
- Shelf grid: `grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 md:gap-4 lg:grid-cols-6`.

## Shape, elevation, motion, icons

- Radius base `--radius: 0.75rem`. Cards and sheets `rounded-xl`; buttons and inputs `rounded-lg`; chips and score buttons `rounded-md`; the shelf's Add button `rounded-full`.
- Flat by default with a `border`. Only the bottom bar (`shadow-sm`) and the shelf's Add button (`shadow-md`) carry a shadow. Cards may lift on hover, on pointer devices only.
- Motion: 150 to 200ms ease out for press and hover, always behind `motion-safe:` so reduced motion turns it off.
- Icons: lucide. 20px (`size-5`) in tabs and buttons, 24px (`size-6`) for the shelf's Add button and the brand mark. The brand mark is `Dices`. Decorative icons get `aria-hidden`.

## Components

### App shell (built)

Code in [`src/components/app-shell/`](../src/components/app-shell/); tabs in [`src/lib/app-shell/nav.ts`](../src/lib/app-shell/nav.ts).

- **Header**: sticky, 56px, translucent `bg-background` with blur and a bottom border. Wordmark (`Dices` + `shell.brand`) links to `/`. From `md` up it also shows the tabs as inline links.
- **Bottom tab bar**: phones only, fixed to the bottom, 64px plus the iPhone safe area, `bg-card`, top border, `shadow-sm`. Icon above label, equal widths. Tabs are places to go, never actions. The bar comes after `<main>` so keyboard order is header, main, bar.
- **Report button** (spec 0022): in the header between the links and the language menu, for everyone. A `Flag` icon button, 44px on phones, with the word "Report" from `md` up. Its menu has WhatsApp, Email, and Copy email address; a copy message hangs under the header. It is an action, so it is never a tab. An empty `REPORT_WHATSAPP` or `REPORT_EMAIL` hides its items, and with both empty the button does not show.
- **Two tab rule**: the bar and the inline links render only when the viewer has 2 or more enabled tabs. When the bar renders, `<main>` gets matching bottom padding so nothing hides behind it.
- **Active tab**: `aria-current="page"`, primary color, an indicator bar on top (tabs) or underneath (header links).
- **Adding a page to the nav**: flip its `enabled` flag in `nav.ts`. Don't add tabs anywhere else. The shell owns the page's only `<main>`; pages render a plain wrapper.

### Shelf Add button (spec 0017)

Code in [`src/components/shelf/add-game-button.tsx`](../src/components/shelf/add-game-button.tsx). Signed in members only, on the shelf page only: a 56px round primary button with a `Plus` and `shadow-md`, fixed at the bottom right on the page gutter (above the bottom bar and the home indicator on phones). It sits under the bar, the header, and the game sheet (`z-30`), and brings a spacer so the last row of games scrolls clear of it.

### Game card (feature 8)

Square cover (`aspect-square object-cover rounded-lg`), the name clamped to 2 lines, then one fact per line: players (`Dices`), duration (`Clock`), and owner count (`Users`), with words ("3–10 players"). A missing fact is left out; cards narrower than 120px hide the icons. The rating is not on this card, it lives in the game sheet (spec 0007). The whole card is one link to the game page. A skeleton version keeps the same footprint.

On the shelf a layout picker (four icon buttons, `size-11`, pressed state `bg-card` with a primary icon) switches the card in place, and the `shelf-layout` cookie remembers it (spec 0007, AC-17 to AC-20). Columns are phone / `sm` / `md` / `xl`:

- **Grid** (default): the card above, 2 / 3 / 6 / 10.
- **Compact**: 3 / 4 / 8 / 12, square cover, name 14px, players only.
- **List**: 1 / 1 / 2 / 3 columns of rows: a 64px cover (72px from `md`), the name on one line with an ellipsis, the facts on one wrapping row under it, a bottom border.
- **Covers**: 4 / 6 / 8 / 12 with a 6px gap (8px from `md`), the cover only; the name stays in the link as `sr-only`.

The cards render once on the server and style themselves with `group-data-[layout=…]` variants from the list's `data-layout`. The loading skeleton keeps the Grid shape for every layout.

### Shelf search and filters (spec 0021)

Code in [`src/components/shelf/`](../src/components/shelf/) (`shelf-filters.tsx`, `filter-panel.tsx`, `owner-filter.tsx`, shared classes in `filter-styles.ts`). Design A on the [search and filter canvas](https://claude.ai/artifact/8ExoTAiDrhzQDhMxYm4H5m). Top to bottom:

1. **Search row**: a 48px search field (`rounded-xl border-input bg-card`, `Search` inside on the left, `text-base`) and a Filters button of the same height (`SlidersHorizontal`) that shows the number of picks ("Filters · 3").
2. **Chips**: one removable pill per pick (`bg-secondary`, 44px, an `X`), then an underlined "Clear all" in `primary`. The shelf opens with an "All owners" chip (owned games only); it is the default, not a pick, so it adds nothing to the Filters number, and Clear all shows only when something differs from it.
3. **Count line** (`role="status"`): "111 of 1,054 games" while the default or any pick narrows, "1,054 games" only for every game (`games=all`) with no search.
4. The layout picker and the games. Games that do not match are hidden, not removed. Nothing matching shows the empty block with a `SearchX` icon and "Clear all". When only games nobody owns match, the block says so and leads with a filled "Search all games", with Clear all as an outlined second button.

**Filters panel**: a bottom sheet on phones (`rounded-t-[28px]`, at most `90dvh`), a 420px side panel from `md` (`rounded-l-[28px]`), over a `bg-foreground/50` backdrop. Owner (a type to search list drawn in the flow, headed by an "All owners" row with the owned game count, then each member with their game count), Players (a stepper from "Any number"), Duration and the three category groups (toggle pills with `aria-pressed`, filled `primary` when on). Picks apply at once; the full width "Show N games" button only closes. At a limit, a stepper button is `aria-disabled`, so it keeps focus.

### Cover placeholder tile (feature 8)

For a game with no cover: a square tile in `bg-cover-N`, where N is a stable hash of the game id mod 6, plus 1. It shows a `Dices` icon and the first character of the game name (works for Chinese names), in `text-foreground`. It has `role="img"` and the game name as its label.

### Score input (feature 12)

shadcn `ToggleGroup`, single choice, inside a `Field` with a `FieldLabel` and the chosen value shown large beside the label. 1 to 10 scales: `grid-cols-5 sm:grid-cols-10` (two rows of 5 on a phone). 1 to 5 scales: one row of 5. Each item at least 44px tall, `rounded-md`, `tabular-nums`, with an `aria-label` like "Luck 7 of 10". Arrow keys move between values.

### Form fields (feature 6 or 7, whichever builds the first form)

Server Action plus `useActionState`, one Zod schema shared by server and client, laid out with shadcn `FieldGroup`, `Field`, `FieldLabel`, `FieldDescription`, `FieldError`. The error sits under its field and the control gets `aria-invalid`. Inputs are `text-base` (16px). Submit is full width on phones, shows a spinner and is disabled while pending. The form sits in `max-w-xl`.

### State blocks (feature 8)

- **Empty**: shadcn `Empty` with an icon, a title, one line of help, and an optional action.
- **Loading**: `Skeleton` shaped like the real content (`bg-muted`).
- **Error**: the Empty layout with a `destructive` icon and a Retry action.
- All of their text goes through next-intl.

### Game detail sheet (feature 9, Cover Tint)

Tapping a game on the shelf opens this sheet over the shelf. Its colors come from the game's own cover, so every game gets its own theme. The color math is built and tested ([`src/lib/design/cover-tint.ts`](../src/lib/design/cover-tint.ts)); The real sheet is built (feature 9, spec 0008): code in [`src/components/game-sheet/`](../src/components/game-sheet/), data from `getGameDetail` in [`src/lib/games/detail.ts`](../src/lib/games/detail.ts). `/design` shows it in four states (complete, no tint, no description and no ratings, no owners), plus the loading and error blocks.

**Anatomy, top to bottom**:
1. **Cover**: full bleed, `object-cover`, about half the sheet (`h-[52dvh] max-h-[30rem]`). No cover: the cover placeholder tile, stretched.
2. **Fade**: the lower part of the cover melts into the theme tint, reaching solid tint before any text starts. Text never sits on raw art.
3. **Body**: a gradient from tint (held to 55%) down to deep.
4. **Glass buttons**: Close top left, Share top right, 44px, round, glass fill, line border.
5. **Title**, centered, `text-3xl font-bold tracking-tight`, clamp 2 lines; then two chips: rating (`Star`, hidden with no ratings) and owners (`Users`).
6. **Stats card**: Players, Minutes, Owners. `rounded-[22px]`, card fill, line border and dividers; label `text-xs uppercase` in muted ink over a `text-2xl font-bold tabular-nums whitespace-nowrap` value. Missing value: "?".
7. **Description**: clamp 4 lines, then an underlined "More".
8. **Owners list** (feature 9).
9. **Dock**: floating pill, dock fill with blur. "I own this" is filled with ink, its text in inverse ink; until feature 7 it is disabled with a "Coming soon" hint inside it. Beside it: Share.

**Cover Tint colors**: the server samples the average color of the bottom 20% of the cover once, when the cover is saved, and stores it as `games.cover_tint` (`#rrggbb`). On render, `coverTheme(cover_tint)` returns every color the sheet needs:

| Variable | What it is |
|---|---|
| `--sheet-tint` / `--sheet-deep` | the calmed cover color (chroma at most 0.14, a bit darker), and a darker shade for the bottom |
| `--sheet-ink` | text and icons: white, or `#1b1410` on pale tints, always 4.5:1 or better |
| `--sheet-ink-muted` | secondary text (ink at 82% or more, still 4.5:1) |
| `--sheet-ink-inverse` | text on an ink filled button |
| `--sheet-line`, `--sheet-chip`, `--sheet-card`, `--sheet-glass`, `--sheet-dock` | borders, chips, stats card, glass buttons, dock |

- Set the variables inline on the sheet's root (`style={{ "--sheet-tint": theme.tint, ... }}`) and style with `bg-(--sheet-tint)`, `text-(--sheet-ink)` and so on. This is the **one** place colors come from data; everywhere else stays on tokens.
- Focus rings on the themed controls use ink: `focus-visible:ring-(--sheet-ink) focus-visible:ring-offset-(--sheet-tint)`.
- No cover tint: `coverTheme(NEUTRAL_SHEET_TINT)`, one fixed warm sand (`src/lib/games/detail.ts`). The cover area then shows the placeholder tile in that same tint, so the fade is seamless.
- The sheet ignores the device's light or dark setting: the cover decides. The page behind is light too.

**Frame and motion**: phones get a bottom sheet (`h-[96dvh]`, `rounded-t-[32px]`, dimmed page behind); from `md` a centered dialog (`max-w-lg`, `rounded-[28px]`) with a soft blurred glow in the tint behind it. Open: the tapped card grows into the modal (340ms ease out) and the backdrop fades in with it; close: it shrinks back into the card (260ms) and the backdrop fades out in step. The modal is squeezed into the card's cover box with one uniform scale and a bottom crop, then animated to its real box (FLIP, in `sheet-motion.ts`). With no card in view it slides and fades; with reduced motion it just appears.

**Modal, page, and accessibility**: a tap on a game card does not navigate. `SheetLink` (the card's link) opens one client modal on the same page, in the same frame as the tap: it shows a preview from the card's own name, tint, owner count, and rating (`SheetPreview`), and the full sheet replaces it when the server answers. The server answer is the Server Action `loadGameSheet(id, locale)`, which returns plain data (`SheetData`, built by `buildSheetData`); hover, focus, and touch on a card start it early, and results are remembered for the visit. One presentational `SheetView` draws the sheet for both the modal and the page, so they cannot differ. The URL never changes: opening adds one history entry with the same address, Close pops it, and the browser's Back closes the modal. `/games/[id]` still exists as a plain page (the shared link and direct visits), with the app shell around it and a Close link to the shelf. The modal is `SheetHost` (shadcn Dialog, Base UI), mounted once in the `[locale]` layout: `role="dialog"` labelled by the title, focus trapped, `Esc` and the dimmed area close, focus returns to the tapped card. Share is one behavior for both Share buttons (`ShareProvider`): the native sheet, else copy the game's own link (`/{locale}/games/{id}`) with a polite "Link copied" message.

### Auth Dice Galaxy scene (feature 6, second scoped theme)

The sign in page (both modes and the invite step), forgot password, and reset password sit in the "Dice Galaxy" scene (spec 0010, AC-16 to AC-21): a cream to warm sand sky (the "Cream Table" colors, spec 0015 AC-14) with a clay rocket, dice, a ringed planet, and a cloud bank that the white form card rests on. It is the second scoped theme after Cover Tint and exists only inside `.auth-scene`; the header, the tab bar, `/me`, `/privacy`, and the rest of the site use the site tokens. The scene shares their cream and terracotta family. Design source: design D on the [Sign-in Page Options canvas](https://claude.ai/artifact/DZFyiGJt9u5mP3sL34Rfnk). Code in [`src/components/auth/`](../src/components/auth/) (`auth-scene.tsx`, `auth-decor.tsx`, `auth-field.tsx`, `password-toggle.tsx`, `form-parts.tsx`).

**Anatomy, back to front**:
1. **Scene** (`AuthScene`): full bleed inside `<main>`. It cancels the page gutter and the shell's `--main-pt` and `--main-pb`, then pads itself back so nothing hides behind the bottom bar. The column (at most 440px) is pushed down with `mt-auto`, so on a tall screen the card still rests on the clouds and the extra sky opens up above it.
2. **Sky and art** (`AuthDecor`, one `aria-hidden` layer): a window wide layer (`w-screen`, centered; the body's `overflow-x: clip` stops a sideways scrollbar) painted with a top to bottom gradient, `--auth-sky` to `--auth-sky-mid` to `--auth-sky-deep`. Inline SVG only, no image files: stars (two groups twinkle), a ringed planet, a terracotta die (`rose` tone) and a sage die (`clay` tone), sparkles, and from `lg` a big rocket whose trail lands in the clouds. Side pieces are placed from the page center (`left-[calc(50%+…)]`, `right-[calc(50%+…)]`), so none covers the card at any width. The cloud bank is a 2560 wide SVG that scales by its height only, so the puffs keep one size on every screen; a cream strip under it fills the bottom padding, so the clouds run on under the phone tab bar.
3. **Heading** (`AuthCard`): below `lg`, a small rocket with its trail (`RocketHero`); then the `h1` (`text-4xl md:text-5xl font-bold`, `--auth-on-sky`) and the subheading (`--auth-on-sky-muted`), centered on the sky.
4. **Form card**: `--auth-card`, `rounded-[32px]`, a deep soft shadow (`--auth-shadow`). Its lower edge sits in the clouds: the scene's bottom padding is shorter than the cloud bank and reaches below the dips between the puffs.
5. **Fields** (`AuthField`, `look="scene"`): `h-13 rounded-xl`, `--auth-field` fill, a 1px `--auth-field-line` border (3:1), the lucide icon inside the field on the left in `--auth-icon` (`Mail`, `Lock`, `User`, `KeyRound`). The label is a real `<label>`, `sr-only`, repeated as the placeholder. Hint and error sit under the field, linked with `aria-describedby`.
6. **Password toggle** (`PasswordToggle`): 44px `Eye`/`EyeOff` button in the field's right end, `aria-pressed`, a fixed name "Show password" (a toggle keeps one name), `aria-controls` the input. A mouse press keeps focus and the caret in the input. `/me` password fields get it too.
7. **Submit button**: `h-14 rounded-full`, filled from `--auth-button-from` to `--auth-button-to` (both terracotta today, so it reads solid); the white label passes 4.5:1. Press scale 0.98 under `motion-safe:`.
8. **Footer line** (`AuthFooter`): "Don't have an account? Sign up" or "Already a member? Sign in", 44px link, keeps `next`. "Forgot password?" sits right aligned under the password field. Forgot password has "Remembered it? Sign in".

**Font**: Baloo 2 through `next/font` in `auth-scene.tsx` (Latin only, loaded only on these pages), exposed as `--font-baloo` and used by the `font-auth` stack in `@theme`; Chinese falls back to the same device fonts as the rest of the site. Build the scene class as a plain string (`authSceneClass`), not through `cn`: tailwind-merge can read the font variable class as a second `font-*` class and drop `font-auth`.

**Motion**: the planet and the dice float 8px on a 7s loop (`animate-auth-float`), and two star groups twinkle (`animate-auth-twinkle`), only under `motion-safe:`. The float animates `transform`, so a piece's tilt uses Tailwind's `rotate-*` (the separate `rotate` property).

**Rocket in flight** (trail design 5, "Exhaust puffs + flame", picked on the [Rocket trail picker](https://claude.ai/artifact/Bp7G64GWmaKvzdfEH8oFHg)): both rockets share `RocketFlight` in `auth-decor.tsx`, each with its own `Flight` numbers (`SMALL_FLIGHT`, `BIG_FLIGHT`) in its SVG units.
- The rocket, its trail, the light, and the puffs bob 6px as one group on a 6s loop (`animate-auth-bob`), so the trail never comes loose. The bob sits on a wrapping `<g>`, never on the `<g>` that carries the rocket's `transform` attribute.
- A flame (gold `--auth-gold`, orange `--auth-flame`, white core `--auth-clay`) is drawn behind the body at the nozzle and flickers from its top edge (`origin-top transform-fill`, `animate-auth-flicker`, 1.2s).
- Five puffs leave the flame's tip 0.6s apart, drift down the trail, grow, and fade (`animate-auth-puff`, 3s). A soft light slides from the nozzle along the trail, clipped to the trail's outline (`animate-auth-shimmer`, 3.2s). Each puff and the light read their path from `--auth-mid-*` and `--auth-end-*` classes set per rocket.
- With reduced motion nothing moves, and the puffs and the light stay hidden (`opacity-0`). The clip and gradient ids come from `useId`, so two rockets on one page never share them.

**Tokens** (on `.auth-scene` in `src/app/globals.css`, Tailwind names `bg-auth-*`, `text-auth-*`, `fill-auth-*`): sky `--auth-sky`, `--auth-sky-mid`, `--auth-sky-deep`, `--auth-glow`, `--auth-haze`, `--auth-star`; text on the sky `--auth-on-sky`, `--auth-on-sky-muted`; card `--auth-card`, `--auth-field`, `--auth-field-line`, `--auth-icon`, `--auth-ink`, `--auth-ink-muted`, `--auth-link`, `--auth-ring`, `--auth-danger`, `--auth-danger-bg`, `--auth-shadow`; button `--auth-button-from`, `--auth-button-to`, `--auth-on-button`, `--auth-button-glow`; art `--auth-clay`, `--auth-clay-shade`, `--auth-clay-deep`, `--auth-die`, `--auth-die-shade`, `--auth-die-deep`, `--auth-pip`, `--auth-rose-light`, `--auth-rose`, `--auth-rose-deep`, `--auth-fin`, `--auth-window`, `--auth-gold`, `--auth-spark`, `--auth-flame`. Every text pair is in `src/lib/design/contrast.test.ts`; text on the sky is checked on all three stops.

- The art colors (clay, die, rose, gold, haze, glow, star, spark) are fills only, never text.
- Use `--auth-*` only inside `.auth-scene` (or an element carrying `authSceneClass`); outside it they do not resolve.
- The sky gradient is the one arbitrary background (`bg-[radial-gradient(…var(--auth-sky)…)]`), and it references tokens only.
- Errors and notices are a `rounded-xl` `--auth-danger` on `--auth-danger-bg` alert with a `CircleAlert` icon. "Check your email" shows an envelope in a gradient circle.
- Loading (`AuthSkeleton` in `auth-scene.tsx`) keeps the small rocket, light bars for the heading, and the white card with field shaped bars.

When a feature builds one of these, it adds a block for it to `/design` and updates its rules here if the build changed them.

## Do and don't

- Do take every color from a token. Don't write `#hex`, `oklch()`, or `bg-[...]` colors in components. The one exception is the game detail sheet, whose colors come from `coverTheme()` through the `--sheet-*` variables. The auth Dice Galaxy scene uses its own `--auth-*` tokens, still from CSS, only inside `.auth-scene`.
- Do use `text-muted-foreground` for secondary text. Don't fade text with opacity, which breaks the contrast test's guarantee.
- Do keep the shell a Server Component. Only `NavLink` is client code; pass it translated labels as props.
- Don't add a dark theme or a theme toggle without a new spec.
- Don't put anything interactive under 44px, even an icon button.
