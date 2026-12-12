import { expect, test, type Page } from "@playwright/test";
import en from "../messages/en.json";
import zh from "../messages/zh.json";
import { adminClient } from "./support/admin";

// Spec 0013 amendment (search on Review), AC-39 to AC-45. Needs the local
// Supabase stack with the seed (the admin is mei@example.com, password
// `password123`): `adminClient` refuses any other host. Playwright reuses a dev
// server already on port 3000, so stop one that points at the real project
// first. Each run makes its own games and removes them afterwards.

test.describe.configure({ mode: "serial" });
test.setTimeout(90_000);

const filter = en.shelf.filter;
const reviewFilter = en.review.filter;
const tag = `Zq${Date.now()}`;
const made: number[] = [];
let mechanic: { id: number; slug: string; name: string } | null = null;

async function makeGame(
  label: string,
  fields: { players_min?: number; players_max?: number },
  withMechanic = false,
) {
  const admin = adminClient();
  const { data, error } = await admin
    .from("games")
    .insert({ name: `E2E Search ${tag} ${label}`, ...fields })
    .select("id, name")
    .single();
  if (error) throw error;
  made.push(data.id);
  if (withMechanic && mechanic !== null) {
    const link = await admin
      .from("game_mechanics")
      .insert({ game_id: data.id, mechanic_id: mechanic.id });
    if (link.error) throw link.error;
  }
  return data;
}

let big: { id: number; name: string };
let small: { id: number; name: string };

test.beforeAll(async () => {
  const { data, error } = await adminClient()
    .from("mechanics")
    .select("id, slug, name_en")
    .order("position")
    .limit(1)
    .single();
  if (error) throw error;
  mechanic = { id: data.id, slug: data.slug, name: data.name_en };
  big = await makeGame("Party", { players_min: 8, players_max: 12 }, true);
  small = await makeGame("Duel", { players_min: 2, players_max: 2 });
});

test.afterAll(async () => {
  if (made.length > 0) {
    await adminClient().from("games").delete().in("id", made);
  }
});

async function signInAsAdmin(page: Page) {
  await page.goto("/en/sign-in");
  const submit = page.locator("form button[type=submit]");
  await expect(submit).toBeEnabled({ timeout: 30_000 });
  await page.getByLabel("Username or email").fill("mei@example.com");
  await page.getByLabel("Password", { exact: true }).fill("password123");
  await submit.click();
  await expect(page).not.toHaveURL(/sign-in/, { timeout: 30_000 });
}

async function noSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

const rowOf = (page: Page, name: string) =>
  page.getByRole("listitem").filter({ hasText: name });

test("typing a name narrows the whole list and writes the address", async ({
  page,
}) => {
  await signInAsAdmin(page);
  await page.goto("/en/admin/review");

  // Lower case and without the spaces still finds both (AC-40).
  await page
    .getByRole("searchbox", { name: reviewFilter.search })
    .fill(`e2esearch${tag.toLowerCase()}`);
  await expect(page).toHaveURL(/[?&]q=/);
  await expect(page.getByText("2 games match", { exact: true })).toBeVisible();
  await expect(rowOf(page, big.name)).toBeVisible();
  await expect(rowOf(page, small.name)).toBeVisible();
  await noSidewaysScroll(page);
});

test("players and a mechanic from the panel apply when it closes", async ({
  page,
}) => {
  await signInAsAdmin(page);
  await page.goto(`/en/admin/review?q=${tag}`);
  await page.getByRole("button", { name: filter.button }).click();
  const panel = page.getByRole("dialog", { name: filter.title });
  await panel
    .getByRole("button", { name: mechanic?.name ?? "", exact: true })
    .click();
  // Nothing is read until the panel closes (AC-41).
  await expect(page).not.toHaveURL(/mechanic=/);
  await panel.getByRole("button", { name: reviewFilter.apply }).click();

  await expect(page).toHaveURL(new RegExp(`mechanic=${mechanic?.slug}`));
  await expect(rowOf(page, big.name)).toBeVisible();
  await expect(rowOf(page, small.name)).toHaveCount(0);
  await expect(
    page.getByRole("button", {
      name: filter.buttonCount.replace("{count}", "1"),
    }),
  ).toBeVisible();

  // A chip removes its pick at once (AC-43).
  await page
    .getByRole("button", {
      name: filter.remove.replace("{label}", mechanic?.name ?? ""),
    })
    .click();
  await expect(page).not.toHaveURL(/mechanic=/);
  await expect(rowOf(page, small.name)).toBeVisible();
});

test("a player range from the address keeps overlapping games", async ({
  page,
}) => {
  await signInAsAdmin(page);
  await page.goto(`/en/admin/review?q=${tag}&players=10-15`);
  await expect(rowOf(page, big.name)).toBeVisible();
  await expect(rowOf(page, small.name)).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: `Remove 10 to 15 players` }),
  ).toBeVisible();
});

test("no match shows the empty state, and Clear all brings the list back", async ({
  page,
}) => {
  await signInAsAdmin(page);
  await page.goto(`/en/admin/review?q=${tag}nothinghere`);
  await expect(page.getByText(filter.emptyTitle)).toBeVisible();
  await page.getByRole("button", { name: filter.clearAll }).last().click();
  await expect(page).not.toHaveURL(/[?&]q=/);
  await expect(page.getByText(filter.emptyTitle)).toHaveCount(0);
});

test("the search stays when the tab changes, and /zh speaks Chinese", async ({
  page,
}) => {
  await signInAsAdmin(page);
  await page.goto(`/en/admin/review?q=${tag}`);
  await page.getByRole("link", { name: en.review.tabs.done }).click();
  await expect(page).toHaveURL(/tab=done/);
  await expect(page).toHaveURL(new RegExp(`q=${tag}`));
  // These games are not reviewed, so the Reviewed list has none (AC-42).
  await expect(page.getByText(filter.emptyTitle)).toBeVisible();

  await page.goto(`/zh/admin/review?q=${tag}`);
  await expect(
    page.getByRole("searchbox", { name: zh.review.filter.search }),
  ).toHaveValue(tag);
  await noSidewaysScroll(page);
});
