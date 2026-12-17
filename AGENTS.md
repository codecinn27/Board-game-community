<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Community Board Game Shelf

## Stack

- **Language / Runtime**: TypeScript (strict), Node 22 (`.nvmrc`, `engines`)
- **Framework**: Next.js 16 App Router, React 19, Server Components by default
- **Key dependencies**: Supabase (Postgres, Auth, Storage via `@supabase/ssr`), Tailwind CSS 4 + shadcn/ui, next-intl, Vitest
- **Package manager**: pnpm (pinned in `packageManager`)
- **Hosting**: Vercel (Singapore), Supabase (Singapore)

## Build approach

Tracer Bullet (prove one real thread through every layer first, then thicken it one strand at a time).

## Commands

```bash
pnpm install
pnpm dev
pnpm build
pnpm lint        # eslint --max-warnings=0, any warning fails
pnpm format      # prettier --write .
pnpm format:check
pnpm typecheck   # next typegen && tsc --noEmit
pnpm test        # vitest run
pnpm test:e2e    # Playwright at 360px and 1280px, light and dark (starts pnpm dev, needs .env.local)
supabase test db # pgTAP database tests (needs Docker Desktop running)
supabase db push # apply migrations to the linked real project
pnpm seed:games # check data/games.json, upload data/covers/* to the `covers` bucket (needs the secret key in .env.local, or pass --skip-upload), and write supabase/games-data.sql (idempotent SQL for the real project, run it in the SQL editor)
```

Docker Desktop's CLI is in `C:\Users\kobe9\AppData\Local\Programs\DockerDesktop\resources\bin`. Git Bash gets it from `~/.bash_profile`; if `docker` is not found, add that folder to `PATH` (details in [supabase/AGENTS.md](supabase/AGENTS.md)).

## Specs

Stored in `docs/specs/`. Format: `docs/specs/NNNN-title.md`. Feature scope lives in `docs/scope/scope.md`.

Before writing a spec, scan `docs/specs/` for one that already covers the same page or URL. A feature added to a page that already has a spec (for example, a grid view picker on `/shelf`) goes into that spec as an amendment: new ACs, build steps, and an `## Update` note. Create a new `NNNN` spec only for a new page or URL, or for a concern no existing spec covers.

Design artifacts (option boards and mocks published as claude.ai artifacts) are also saved in the repo as standalone HTML under `docs/design/<feature>/`, for example `docs/design/shelf/Shelf grid views.html`. Before saving, propose the full path and wait for the user to approve it; never pick the folder or name alone. The spec that the design fed links both the artifact URL and the saved file.

Every time a spec is updated, add a short note of what changed under a `## Update: YYYY-MM-DD` heading. It is the second heading of the file: right after the title and the `Date` and `Status` lines, above `## Summary`. Use a few short bullets. A later date gets its own section above the older ones; more changes on the same date go into that date's section. Still change the body of the spec as well, so it stays true.

## Rules

- Env vars are listed in `.env.example`; real values go in `.env.local` (git ignored). Never commit secrets.
- The Supabase secret key is used only in `src/lib/supabase/admin.ts`, and in `scripts/seed-games.mjs` to upload cover images (it is a Node script, so it cannot import the `server-only` admin client).
- Row level security on every table; public read, member write.
- Tests sit next to the code (`*.test.ts`, Vitest).
- Browser checks live in `e2e/` (Playwright, `playwright.config.ts`); results go to the git ignored `test-results/`.
- Style is enforced by tools, not memory: Prettier (with the Tailwind class sorter), ESLint, and TypeScript `strict` plus `noUncheckedIndexedAccess`. Use explicit guards, never `!`. Type imports are inline (`import { type X }`). Unused names start with `_`.
- The admin client (`@/lib/supabase/admin`) may be imported only from `src/lib/supabase/**`, files named `actions.ts`, `route.ts`, `src/proxy.ts`, and tests. ESLint fails anywhere else.
- Read env vars through `requireEnv` in `src/lib/supabase/env.ts`, not `process.env.X!`.
- Files and folders are lowercase kebab case. Import with `@/`. Group by feature: `src/lib/<feature>/`, `src/components/<feature>/`. `src/components/ui/` is shadcn generated, edit it only through the shadcn CLI.
- New logic and every RLS policy change need a test. No coverage gate.
- Mobile first UI; all user facing text goes through next-intl (English and Chinese).
- Messages live in `messages/en.json` and `messages/zh.json` with the same keys (checked by `src/i18n/messages.test.ts`); the locale comes from the `[locale]` URL segment (languages in `src/i18n/routing.ts`), and `src/i18n/request.ts` loads the messages, Chinese over English as a fallback.
- Pages live under `src/app/[locale]/` (`/en/...`, `/zh/...`); `src/proxy.ts` redirects unprefixed paths. Each page's `generateMetadata` returns `alternates: await getAlternates("<path>")` from `@/i18n/alternates` (canonical plus hreflang).
- Import `Link`, `redirect`, `usePathname`, and `useRouter` from `@/i18n/navigation`, never `next/link` or `next/navigation`; send messages to the browser only through `IntlClientProvider` with picked namespaces. Raw text in JSX under `src/app/` and `src/components/` fails lint (the `/design` page, `src/components/ui/`, and tests are exempt).
- Show timestamps with `LocalTime` (`src/components/time/local-time.tsx`), never format dates by hand.
- next-intl's middleware does not load under Vitest, so proxy redirects and the language cookie are tested in `e2e/two-languages.spec.ts`.
- Home, shelf, and the game sheet read live rows from Supabase (spec 0009). Components never query: only the `get*` functions in `src/lib/games/` do (`getHomeData`, `getShelfData`, `getGameDetail`, `getGameIds`), each a `"use cache"` read through `createPublicClient()` tagged `GAMES_TAG` (`src/lib/games/cache.ts`, 5 minute `games` profile in `next.config.ts`). Call `revalidateGames()` after any write that changes a game, owner, or rating. Pure builders (`buildHomeData` and friends) are tested on `src/lib/games/fixtures.ts`.
- The API returns at most 1,000 rows per request and cuts the rest without an error. Read a whole table through `fetchAll` (`src/lib/games/fetch-all.ts`) with a unique order.
- Shelf reads through `src/lib/games/shelf.ts` (`getShelfData`, `compareNames`); `searchParams` is read only inside `ShelfLoader` under `Suspense` (Cache Components), never in the page. Shelf pieces live in `src/components/shelf/`; `CoverTile` is in `src/components/games/`.
- Shelf search and filters run in the browser (spec 0021): `ShelfFilters` hides server rendered cards (never removes them), with the rules in the pure `src/lib/games/shelf-filter.ts`. The picks held in `useShelfPicks` are the truth and the address is a copy, written with `history.replaceState(null, ...)` and never while the filters panel is open. Client code must not import `@/lib/games/shelf` at run time (it pulls the cached Supabase read into the browser bundle).
- Cover images live in the public `covers` bucket (150 KB cap, set by migration `20261105090000_cover_size_limit.sql`). `games.cover_path` holds the file name, `coverUrl()` in `src/lib/games/cover-url.ts` builds the public URL, and `CoverTile` takes a `path` and shows it with `next/image` (the host is allowed in `next.config.ts` from `NEXT_PUBLIC_SUPABASE_URL`), anchored to the top, falling back to the tint tile when there is no path. Source files sit in `data/covers/` and `pnpm seed:games` uploads them. Every `CoverTile` must pass a `sizes` that matches how wide it really shows (the widest layout if a picker changes it). `next.config.ts` keeps few image widths and caches resized copies for `COVER_CACHE_SECONDS` (30 days, in `src/lib/games/cover-image.ts`), as long as the recycle bin keeps a trashed cover. So a cover file name is never overwritten, and `uploadCover` skips names still in `cover_trash`.
- The game sheet reads through `getGameDetail` in `src/lib/games/detail.ts`. Every game card is a `SheetLink` that opens the sheet as a modal on the same page (no navigation); `/games/[id]` is the plain page for direct visits and shared links. File map and rules: [src/components/game-sheet/AGENTS.md](src/components/game-sheet/AGENTS.md).
- `src/proxy.ts` also rewrites an unknown or invalid `/{locale}/games/{id}` to the catch all, so it answers a real 404 status (a prerendered dynamic route would serve its shell with 200 on a first unseen id); its matcher has a second entry for game paths because the first skips paths with a dot.
- A client component that reads the path with `usePathname` must sit inside `Suspense` (see `NavLink`) or read `window.location` when the event happens (see `LanguageMenu`), because dynamic routes such as `/games/[id]` reject it outside `Suspense`.
- A Server Action has no route, so `next/root-params` fails there: pass the locale in as an argument. Return plain data from it, not rendered UI that uses client components.
- Page side padding for the header and `<main>` is the `--page-gutter` variable in `src/app/globals.css` (24, 52, 60, 80px by breakpoint); use it for anything that must line up with the page edge.
- The top and bottom padding of `<main>` are the `--main-pt` and `--main-pb` variables (set in `src/components/app-shell/app-shell.tsx`); a full bleed block cancels them with negative margins, as `AuthScene` does.
- The shadcn CLI can write `import { cn } from "cn"` and add a stray `cn` npm package; change the import to `@/lib/utils` and drop the package.
- Shell tabs come only from `src/lib/app-shell/nav.ts` (`enabled` plus `audience`); the bottom tab bar shows only at 2 or more visible tabs. Tabs are pages, not actions.
- Add game is not a tab: `AddGameButton` (`src/components/shelf/add-game-button.tsx`) floats on the shelf page for signed in members, under its own `Suspense` outside the one holding `ShelfLoader`, so the cached page stays static (spec 0017).
- The app ships no service worker. In dev only, `src/app/sw.js/route.ts` answers `/sw.js` with a cleanup worker that deletes Cache Storage and unregisters itself, so a worker another app left on `localhost:3000` cannot serve stale chunks (Turbopack's "module factory is not available"); outside dev it answers 404. Replace this route if the app ever gets a real service worker.
- Comments that start with `// YC:` are the engineer's own notes. Never remove or rewrite them, even when editing or refactoring the code around them; leave them in place.

## Tooling

- Config files: `.prettierrc`, `.prettierignore`, `.gitattributes` (LF endings), `eslint.config.mjs`, `tsconfig.json`, `commitlint.config.mjs`, `.lintstagedrc`, `.husky/`, `.github/workflows/ci.yml`, `.github/dependabot.yml`, `.git-blame-ignore-revs`.
- Husky hooks: `pre-commit` runs lint-staged (ESLint fix and Prettier on staged files), `commit-msg` runs commitlint, `pre-push` runs `pnpm typecheck && pnpm test`. `--no-verify` only for an emergency, and CI still has to pass.
- CI (`checks` job) runs format check, lint, typecheck, tests, Gitleaks, and a commitlint check of the PR title. Dependabot sends grouped weekly PRs. `next build`, pgTAP, and Playwright are not in CI yet.
- Merge with squash, and write the PR title as a Conventional Commit.
- PRs use `.github/pull_request_template.md`, which asks for a native reader check of any changed Chinese text.
- Generated and vendored files are not formatted or linted: `database.types.ts`, `next-env.d.ts`, `.claude`, `.agents`, `supabase/`, and Markdown under `docs/`.

## Git

- Remote: `origin` (https://github.com/codecinn27/Board-game-community.git).
- Branch per feature, named `feat/{number}-{feature}` in kebab case, e.g. `feat/1-data-model`. The number counts feature branches in the order they are created, starting at 1.
- Create the branch once the feature is built, tested, and documented, then commit as each milestone lands.
- Ask the user before every commit, and again before any push or pull request. Never push without a fresh yes.
- Commit messages use Conventional Commits, `type(scope): subject` (types: feat, fix, docs, refactor, test, chore, ci, build, perf, style), checked by commitlint.
- End commit messages with the `Co-Authored-By` trailer from the session.

## Agent skills

- [supabase](.claude/skills/supabase/): `supabase/agent-skills`, Supabase auth, clients, and RLS
- [supabase-postgres-best-practices](.claude/skills/supabase-postgres-best-practices/): `supabase/agent-skills`, Postgres schema and query rules
- [vercel-react-best-practices](.claude/skills/vercel-react-best-practices/): `vercel-labs/agent-skills`, React and Next.js performance
- [vercel-composition-patterns](.claude/skills/vercel-composition-patterns/): `vercel-labs/agent-skills`, component composition
- [deploy-to-vercel](.claude/skills/deploy-to-vercel/): `vercel-labs/agent-skills`, deploying to Vercel
- [shadcn](.claude/skills/shadcn/): `shadcn-ui/ui`, shadcn/ui components and styling
- [playwright-cli](.claude/skills/playwright-cli/): `microsoft/playwright-cli`, browser automation and tests
- Declined: Agent Skills for Prettier, ESLint, Husky, lint-staged, and commitlint (spec 0003 follow-up)

## Context files

- Design system: build all UI to [docs/design.md](docs/design.md) (art direction and the build mandate); token values live in `src/app/globals.css`, and `/design` previews them.
- [src/lib/supabase/AGENTS.md](src/lib/supabase/AGENTS.md) (which Supabase client to use, and the secret key rule)
- [supabase/AGENTS.md](supabase/AGENTS.md) (migrations, pgTAP tests, seed, and running Docker for the local stack)
- [src/components/game-sheet/AGENTS.md](src/components/game-sheet/AGENTS.md) (the game detail sheet: modal, page, store, and animation rules)
- [src/lib/auth/AGENTS.md](src/lib/auth/AGENTS.md) (member accounts: session checks, the invite gate, auth redirects, and the auth pages)
- [src/lib/email/AGENTS.md](src/lib/email/AGENTS.md) (welcome email: transport, daily cap, no addresses in logs)

_Drafted by /audit from the repo, worth a quick human pass. Edit freely: once a line stops matching this draft, later runs treat it as curated and will flag rather than overwrite it._
