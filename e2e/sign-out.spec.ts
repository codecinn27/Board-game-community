import { expect, test } from "@playwright/test";
import en from "../messages/en.json";
import { adminClient, deleteUserByEmail } from "./support/admin";

// Spec 0015, AC-16. Makes a real account, so it runs only with
// `E2E_REGISTER=1` against the local Supabase stack.

const password = "e2e-password-1";
const made: string[] = [];

test.afterEach(async () => {
  for (const email of made.splice(0)) await deleteUserByEmail(email);
});

test("signing out shows the shelf until home appears (AC-16)", async ({
  page,
}, testInfo) => {
  test.skip(
    process.env.E2E_REGISTER !== "1",
    "creates a real account: needs the local Supabase stack",
  );
  const letters = testInfo.project.name.toLowerCase().replace(/[^a-z]/g, "");
  const email = `e2e${Date.now()}out${letters}@example.com`;
  const { error } = await adminClient().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      full_name: "Mei E2E",
      // A member with no location would be sent to the step (spec 0019).
      location_country: "MY",
      location_state: "penang",
    },
  });
  if (error) throw error;
  made.push(email);

  await page.goto("/en/sign-in?next=%2Fme");
  await page.getByLabel(en.auth.fields.identifier).fill(email);
  await page
    .getByLabel(en.auth.fields.password, { exact: true })
    .fill(password);
  const submit = page.locator("form button[type=submit]");
  await expect(submit).toBeEnabled({ timeout: 20_000 });
  await submit.click();
  const signOut = page.getByRole("button", { name: en.auth.me.signOut });
  await expect(signOut).toBeVisible({ timeout: 30_000 });

  // Hold the sign out request, so the view stays long enough to check.
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/en/me", async (route) => {
    if (route.request().method() === "POST") await held;
    await route.continue();
  });
  await signOut.click();

  const view = page.getByRole("status").filter({
    hasText: en.auth.me.signingOutTitle,
  });
  await expect(view).toContainText(en.auth.me.signingOutBody);
  await expect(signOut).toBeDisabled();
  // The view covers the whole screen, header and tab bar included.
  expect(await view.boundingBox()).toEqual({
    x: 0,
    y: 0,
    ...page.viewportSize(),
  });
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await page.screenshot({
    path: `test-results/sign-out-${testInfo.project.name}.png`,
  });

  release();
  await expect(page).toHaveURL(/\/en$/, { timeout: 30_000 });
  await expect(view).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: en.shell.tabs.signIn }).first(),
  ).toBeVisible();
});
