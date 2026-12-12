import { expect, test, type Page } from "@playwright/test";
import en from "../messages/en.json";
import zh from "../messages/zh.json";
import { adminClient } from "./support/admin";

// Spec 0013 amendment (delete a game), AC-32 to AC-35 and AC-38. It changes who
// holds the super admin role, so it runs only on request, alone, against the
// local Supabase stack with the seed (mei and sara, password `password123`):
//   E2E_DELETE=1 pnpm test:e2e review-delete --workers=1
// Mei is the super admin and Sara an admin while it runs; both roles, and any
// previous super admin, are put back afterwards. Deletes write admin log rows
// that cannot be removed through the API, so run `supabase db reset` before
// `supabase test db`.

test.skip(
  process.env.E2E_DELETE !== "1",
  "changes the super admin role: needs the local Supabase stack",
);
test.describe.configure({ mode: "serial" });
// Sign in, a fresh dev server compile, and the database setup can pass 30 s.
test.setTimeout(90_000);

const MEI = "00000000-0000-4000-8000-000000000001";
const SARA = "00000000-0000-4000-8000-000000000002";
const del = en.review.delete;
// A 1 by 1 WebP picture.
const WEBP = Buffer.from(
  "UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAwA0JaQAA3AA/vuUAAA=",
  "base64",
);

let previousBoss: string | null = null;
const made: number[] = [];

async function setRole(id: string, role: "member" | "admin" | "super_admin") {
  const { error } = await adminClient()
    .from("profiles")
    .update({ role })
    .eq("id", id);
  if (error) throw error;
}

test.beforeAll(async () => {
  const { data } = await adminClient()
    .from("profiles")
    .select("id")
    .eq("role", "super_admin")
    .maybeSingle();
  previousBoss = data?.id ?? null;
  if (previousBoss && previousBoss !== MEI)
    await setRole(previousBoss, "admin");
  await setRole(MEI, "super_admin");
  await setRole(SARA, "admin");
});

test.afterAll(async () => {
  const admin = adminClient();
  if (made.length > 0) {
    await admin.from("games").delete().in("id", made);
    await admin.from("cover_trash").delete().in("game_id", made);
  }
  await setRole(SARA, "member");
  await setRole(MEI, "admin");
  if (previousBoss && previousBoss !== MEI) {
    await setRole(previousBoss, "super_admin");
  }
});

/**
 * Gives a game a cover file after the page has loaded: `next/image` allows only
 * the `https` storage host, so a local (`http`) cover cannot render in a row.
 */
async function addCover(id: number) {
  const admin = adminClient();
  const path = `e2e-delete-${Date.now()}.webp`;
  const { error } = await admin.storage
    .from("covers")
    .upload(path, WEBP, { contentType: "image/webp" });
  if (error) throw error;
  const update = await admin
    .from("games")
    .update({ cover_path: path })
    .eq("id", id);
  if (update.error) throw update.error;
  return path;
}

/** A game with one owner, one rating, and one comment. */
async function makeGame(label: string, options: { reviewed?: boolean } = {}) {
  const admin = adminClient();
  const name = `E2E Delete ${label} ${Date.now()}`;
  const { data, error } = await admin
    .from("games")
    .insert({
      name,
      reviewed_at: options.reviewed ? new Date().toISOString() : null,
    })
    .select("id")
    .single();
  if (error) throw error;
  made.push(data.id);
  await admin.from("game_owners").insert({ game_id: data.id, member_id: SARA });
  await admin.from("ratings").insert({
    game_id: data.id,
    member_id: SARA,
    best_players: 3,
    time_to_learn: 2,
    luck: 4,
    strategy: 5,
    entertainment: 6,
    recommendation: 7,
  });
  await admin
    .from("comments")
    .insert({ game_id: data.id, member_id: SARA, body: "e2e comment" });
  return { id: data.id, name };
}

async function gameExists(id: number) {
  const { count } = await adminClient()
    .from("games")
    .select("id", { count: "exact", head: true })
    .eq("id", id);
  return count === 1;
}

async function signIn(page: Page, email: string) {
  await page.goto("/en/sign-in");
  const submit = page.locator("form button[type=submit]");
  await expect(submit).toBeEnabled({ timeout: 30_000 });
  await page.getByLabel("Username or email").fill(email);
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

test("the super admin deletes a game to review, after a counted confirm", async ({
  page,
}) => {
  const game = await makeGame("todo");
  await signIn(page, "mei@example.com");
  await page.goto("/en/admin/review?shown=300");

  const row = rowOf(page, game.name);
  await row.getByRole("button", { name: del.button, exact: true }).click();
  const dialog = page.getByRole("dialog", {
    name: del.title.replace("{name}", game.name),
  });
  await expect(dialog).toContainText(
    "1 owner, 1 rating, and 1 comment will go with it.",
  );
  // No cover when the page loaded, so no cover line (AC-33).
  await expect(dialog).not.toContainText(del.cover);
  await noSidewaysScroll(page);

  // Cancel changes nothing (AC-33).
  await dialog.getByRole("button", { name: del.cancel }).click();
  await expect(dialog).toBeHidden();
  expect(await gameExists(game.id)).toBe(true);

  // A cover set after the page loaded still goes to the recycle bin (AC-35).
  const coverPath = await addCover(game.id);
  await row.getByRole("button", { name: del.button, exact: true }).click();
  await dialog.getByRole("button", { name: del.confirm, exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(rowOf(page, game.name)).toHaveCount(0);
  expect(await gameExists(game.id)).toBe(false);

  // The cover is in the recycle bin (AC-35), and the game page is a 404 (AC-34).
  const { data: trash } = await adminClient()
    .from("cover_trash")
    .select("path")
    .eq("game_id", game.id);
  expect(trash).toEqual([{ path: coverPath }]);
  const response = await page.goto(`/en/games/${game.id}`);
  expect(response?.status()).toBe(404);
});

test("the super admin deletes a reviewed game", async ({ page }) => {
  const game = await makeGame("done", { reviewed: true });
  await signIn(page, "mei@example.com");
  await page.goto("/en/admin/review?tab=done");

  await rowOf(page, game.name)
    .getByRole("button", { name: del.button, exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: del.title.replace("{name}", game.name),
  });
  await expect(dialog).not.toContainText(del.cover);
  await dialog.getByRole("button", { name: del.confirm, exact: true }).click();
  // While the dialog is open the rows are hidden from the accessibility tree,
  // so wait for it to close before checking that the row is gone.
  await expect(dialog).toBeHidden();
  await expect(rowOf(page, game.name)).toHaveCount(0);
  expect(await gameExists(game.id)).toBe(false);
});

test("the super admin deletes from the editor, with no unsaved changes prompt", async ({
  page,
}) => {
  const game = await makeGame("editor");
  await signIn(page, "mei@example.com");
  await page.goto("/en/admin/review?shown=300");

  await rowOf(page, game.name)
    .getByRole("button", { name: game.name, exact: true })
    .click();
  const editor = page.getByRole("dialog", { name: en.review.editor.title });
  await editor.getByLabel(en.review.editor.fields.name).fill(`${game.name} x`);
  await editor.getByRole("button", { name: del.button, exact: true }).click();
  const dialog = page.getByRole("dialog", {
    name: del.title.replace("{name}", game.name),
  });
  await dialog.getByRole("button", { name: del.confirm, exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(editor).toBeHidden();
  await expect(page.getByText(en.review.editor.discard.title)).toHaveCount(0);
  await expect(rowOf(page, game.name)).toHaveCount(0);
  expect(await gameExists(game.id)).toBe(false);
});

test("the dialog speaks Chinese on /zh", async ({ page }) => {
  const game = await makeGame("zh");
  await adminClient().from("game_owners").delete().eq("game_id", game.id);
  await adminClient().from("ratings").delete().eq("game_id", game.id);
  await adminClient().from("comments").delete().eq("game_id", game.id);
  await signIn(page, "mei@example.com");
  await page.goto("/zh/admin/review?shown=300");

  await rowOf(page, game.name)
    .getByRole("button", { name: zh.review.delete.button, exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: zh.review.delete.title.replace("{name}", game.name),
  });
  await expect(dialog).toContainText(zh.review.delete.nothing);
  await dialog.getByRole("button", { name: zh.review.delete.cancel }).click();
  expect(await gameExists(game.id)).toBe(true);
});

test("an admin sees no Delete, on the row or in the editor", async ({
  page,
}) => {
  const game = await makeGame("admin");
  await signIn(page, "sara@example.com");
  await page.goto("/en/admin/review?shown=300");

  const row = rowOf(page, game.name);
  await expect(row).toBeVisible();
  await expect(
    row.getByRole("button", { name: del.button, exact: true }),
  ).toHaveCount(0);
  await row.getByRole("button", { name: game.name, exact: true }).click();
  const editor = page.getByRole("dialog", { name: en.review.editor.title });
  await expect(editor).toBeVisible();
  await expect(
    editor.getByRole("button", { name: del.button, exact: true }),
  ).toHaveCount(0);
});
