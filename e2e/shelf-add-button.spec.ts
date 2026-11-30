import { expect, test, type Page } from "@playwright/test";
import en from "../messages/en.json";

// Spec 0017. Local stack with the seed only; the member is the seeded Mei.

async function signIn(page: Page) {
  await page.goto("/en/sign-in");
  const submit = page.locator("form button[type=submit]");
  await expect(submit).toBeEnabled({ timeout: 30_000 });
  await page.getByLabel("Username or email").fill("mei@example.com");
  await page.getByLabel("Password", { exact: true }).fill("password123");
  await submit.click();
  await expect(page).not.toHaveURL(/sign-in/, { timeout: 30_000 });
}

const addButton = (page: Page) =>
  page.getByRole("link", { name: en.shelf.add, exact: true });

test("a guest sees no Add button on the shelf (AC-4)", async ({ page }) => {
  await page.goto("/en/shelf");
  await page.waitForLoadState("networkidle");
  await expect(addButton(page)).toHaveCount(0);
});

test("a member adds from the shelf only, not from the nav (AC-1 to AC-5)", async ({
  page,
}) => {
  await signIn(page);
  for (const path of ["/en", "/en/me"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await expect(addButton(page)).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Add" })).toHaveCount(0);
  }

  await page.goto("/en/shelf?view=owner");
  await expect(addButton(page)).toBeVisible();

  await page.goto("/en/shelf");
  await addButton(page).click();
  await expect(page).toHaveURL(/\/en\/games\/new$/);
});

test("the button is big enough and never hides the last row (AC-6, AC-7)", async ({
  page,
}, testInfo) => {
  await signIn(page);
  await page.goto("/en/shelf");
  const button = addButton(page);
  await expect(button).toBeVisible();
  const cards = page.locator("main li");
  await expect(cards.first()).toBeVisible();

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const box = await button.boundingBox();
  const last = await cards.last().boundingBox();
  if (!box || !last) throw new Error("missing box");
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(last.y + last.height).toBeLessThanOrEqual(box.y);

  await page.screenshot({ path: testInfo.outputPath("shelf-add.png") });
});

test("an open game sheet covers the button (AC-8)", async ({ page }) => {
  await signIn(page);
  await page.goto("/en/shelf");
  const button = addButton(page);
  await expect(button).toBeVisible();
  const box = await button.boundingBox();
  if (!box) throw new Error("missing box");

  await page.locator("main li a").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();

  // Whatever is on top where the button sits, it is not the button.
  await expect
    .poll(() =>
      page.evaluate(
        ([x, y]) =>
          document.elementFromPoint(x, y)?.closest('a[href$="/games/new"]') ===
          null,
        [box.x + box.width / 2, box.y + box.height / 2] as const,
      ),
    )
    .toBe(true);
});
