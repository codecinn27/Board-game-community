# Daily log

One high level sentence per feature built each day, newest first. Written from the git history.

## 2026-12-21

- Search & filters: built the owned games default, so the shelf opens on the 111 games members own with an "All owners" chip that can be removed to show all 1,054 (`games=all`), and a search that only finds unowned games offers "Search all games".

## 2026-12-20

- Search & filters: designed an amendment to spec 0021 so the shelf opens on games members own (an "All owners" pick, removable to show every game with `games=all`, and "Search all games" when only unowned games match); not built yet.
- BGG Top 1000: ratified the pagination as spec 0025 (rank range pages kept as a client fetch, empty ranges show a message, one title for all pages) and added one task to build next, remembering loaded pages for 5 minutes; spec 0024 now points to it.

## 2026-12-18

- BGG Top 1000: the page now shows one rank range per page (`?page=1` to `10`, 100 ranks each) with a grid of ten rank chips and Previous and Next buttons, replacing scroll loading in blocks of 50; designed on a three option board and built on an assumed decision (spec 0025, still to be ratified into spec 0024).

## 2026-12-16

- Cover cost (option A): covers now ask for an image sized to each tile, Vercel keeps resized copies 30 days instead of 4 hours, and uploads skip names still in the recycle bin, so Supabase egress depends on the number of covers, not on visitors (specs 0001, 0020).

## 2026-12-15

- BGG Top 200: designed spec 0024 (replacing 0018), a Top 200 page read from `games.bgg_rank` that loads 50 rows at a time with List and Grid views, plus a BGG rank on shelf cards and the game sheet and a Take photo button on Add a game (amendments to specs 0007, 0008, 0013); the page, nav menu cell, and code are built and tested, but the view rebuild migration still has to be applied to the real database before it works; the shelf rank badge and the game sheet rank chip are built too; the Take photo button on Add a game is built too; the Playwright and `/design` checks are still to do.

## 2026-12-12

- Add a game I own: the manual Add form now offers game feel, theme, and mechanics, saved with the new game (spec 0013).
- User location: built spec 0019 on the local database: a tick "I live in Malaysia" with a short state list or a country search, a gate on member pages and the Own button, locations beside owners for members; the real database push is still to do.
- Batch update games: designed spec 0023, a key protected Postman API that overwrites sent details, tags, and covers on games picked by id and sends changed games back to To review, plus a details endpoint for the ChatGPT prompt; built and checked against the local database (guide, ChatGPT prompt, update workbench, and Postman requests are in docs/automation/002-Batch Update Games; the real project still needs the migration pushed).
- Admin tools: built a super admin Delete button on the Review page (rows and editor) that removes a game and moves its cover to the recycle bin (spec 0013, browser checked at both sizes; the real database push is still to do), and a shelf style search on Review by name, players, and mechanics over the whole list (browser check written, not yet run).

## 2026-12-11

- Search and filters: players and duration are now two thumb range sliders, with duration from 0 to 300 minutes (spec 0021).
- Report an issue: designed a header Report button that opens WhatsApp, email, or copy the address, with the page link in the message (spec 0022, not built yet).

## 2026-12-10

- Home page: the newest covers above the fold now load eagerly, so the main image shows sooner (spec 0006).

## 2026-12-09

- Search and filters: built one shelf with name search and filters for owner, players, duration, and category that a link can share, replacing the By owner view (spec 0021).

## 2026-12-08

- Search and filters: designed one shelf with name search and filters for owner, players, duration, and category, replacing the By owner view (spec 0021).

## 2026-12-05

- Batch add games: decided covers come from BGG box art instead of AI, with new games linked to BGG and credited on their game sheet (spec 0020 update).
- Batch add games: wrote a manual Excel to ChatGPT to Postman workflow, with a browser workbench that shrinks covers to small WebP files and builds the request bodies (docs/automation/001).

## 2026-12-03

- Batch add games: designed and built a key protected API that n8n calls to add up to 10 AI filled games per request, which wait in Review with a "Via form" label (spec 0020).

## 2026-12-02

- User location: designed asking members for their location at sign up (spec 0019) and gathered a list of Malaysian towns to check.

## 2026-12-01

- Shelf cards: each game now shows its players, play time and owner count.
- Add button on the shelf: Add left the nav and is now a floating plus button on the shelf for signed in members.
- BGG Top 200: designed the Top 200 page and its VPN sync script (spec 0018), to be built on the next branch.
- Shelf layouts: designed a picker with four layouts (Grid, Compact, List, Covers) and added it to spec 0007, then built it; the shelf remembers your pick in a cookie.

## 2026-11-30

- Super admin: a community page to change or remove the invite code and choose admins, built and tested locally, not released yet.
- Sign out: game boxes going back on the shelf now fill the screen while you are signed out.

## 2026-11-28

- Google sign in: someone who starts with Google now sees only the Google button (plus a "use email" link) after the invite code.

## 2026-11-27

- Sign in pages: swapped the violet night sky for the cream and terracotta "Cream Table" colors.
- Google sign in: built the Google button behind the invite code; real Google checks still to do.
- Terms of Service: a public `/terms` page in English and Chinese, linked from sign up and the privacy note, ready for Google sign in.

## 2026-11-26

- Category groups: categories are in the edit card and the admin review list, and the docs are synced with the finished features.

## 2026-11-25

- Add a game I own: the review editor now uses a card list.
- Category groups: designed the spec for grouping categories.
- Tests: Playwright can use the real or local env file.

## 2026-11-24

- Add a game I own: about half built, with the database edit fields.

## 2026-11-20

- Add a game I own: wrote the spec files.

## 2026-11-11

- Shelf by owner: added a search filter for each owner's games, then merged it.
- Cleaned up old to fix later notes.

## 2026-11-09

- Welcome email: connected Resend, the mail host and Supabase so emails can be sent.
- Member accounts: added username, display name and confirm password to sign up, and fixed the rocket art.
- Merged member accounts and the welcome email.

## 2026-11-08

- Member accounts: polished the sign in page art.
- Fixed stale pages caused by a leftover service worker.

## 2026-11-07

- Member accounts: sign in works.

## 2026-11-06

- Live data: cover images now anchor to the top so titles are not cropped.

## 2026-11-05

- Live data: covers are limited to 150 KB, and the notes in the rules are updated; merged to main.

## 2026-11-04

- Live data: started replacing the dummy games with real database reads.
- Docs: removed unneeded shelf specs.

## 2026-11-03

- Game detail sheet: the card now opens as a modal with a smooth animation and no page navigation.

## 2026-11-02

- Game detail sheet: first version of the sheet that shows a game's details.
- Dependencies: routine updates.

## 2026-11-01

- Design system: added the cover tint colours and game sheet rules.
- Two languages: added English and Chinese with a language menu.
- Home page: added the hero, top rated and just added shelves.
- Community shelf: added the all games grid with a view switch.
- Merged all four features and synced the docs.

## 2026-10-31

- Design system: built the tabletop look and the mobile first app shell.

## 2026-10-28

- Coding standards: fixed the CI setup, merged the tooling work and the dependency updates.

## 2026-10-27

- Coding standards: set up formatting, lint, commit rules and CI checks so code quality is enforced automatically.

## 2026-10-26

- Data model: finished the database with admin tools, top picks, wishlist, sample data and storage buckets, then merged it.

## 2026-10-24

- Data model: added the database tables for members, games, owners, ratings and comments, with access rules.

## 2026-10-23

- First commit: set up the repository for the board game shelf.

## 2026-10-18

- Started the project from the Create Next App template.
