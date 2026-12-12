import { expect, test, type Page } from "@playwright/test";
import en from "../messages/en.json";
import zh from "../messages/zh.json";
import { adminClient, deleteUserByEmail } from "./support/admin";
import { pickPlace } from "./support/location";

// Spec 0019 (user location). The first group needs only the seed (Mei is
// Penang, Sara is Kuala Lumpur, Jun is Selangor, Arif is Singapore, all with
// password `password123`). The second makes real accounts with no location, so
// it runs only with `E2E_REGISTER=1` against the local Supabase stack.

const password = "e2e-password-1";

async function signIn(page: Page, email: string, secret: string, next = "") {
  await page.goto(`/en/sign-in${next}`);
  const submit = page.locator("form button[type=submit]");
  await expect(submit).toBeEnabled({ timeout: 30_000 });
  await page.getByLabel(en.auth.fields.identifier).fill(email);
  await page.getByLabel(en.auth.fields.password, { exact: true }).fill(secret);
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

const places = [
  "Penang, Malaysia",
  "Selangor, Malaysia",
  "Kuala Lumpur, Malaysia",
  "Singapore",
];

test.describe("owners' locations (AC-9, AC-10)", () => {
  test("a visitor sees no location on a game page", async ({ page }) => {
    await page.goto("/en/games/1");
    // The first visit compiles the page, so give the owners list time to show.
    await expect(page.getByText("Mei", { exact: true }).first()).toBeVisible({
      timeout: 30_000,
    });
    await page.waitForLoadState("networkidle");
    for (const place of places) {
      await expect(page.getByText(place, { exact: true })).toHaveCount(0);
    }
  });

  test("a member sees where each owner lives, and it is gone after sign out", async ({
    page,
  }) => {
    await signIn(page, "sara@example.com", "password123");
    await page.goto("/en/games/1");
    for (const place of places) {
      await expect(page.getByText(place, { exact: true }).first()).toBeVisible({
        timeout: 30_000,
      });
    }

    await page.goto("/en/me");
    await page.getByRole("button", { name: en.auth.me.signOut }).click();
    await expect(page).toHaveURL(/\/en$/, { timeout: 30_000 });
    await page.goto("/en/games/1");
    await page.waitForLoadState("networkidle");
    for (const place of places) {
      await expect(page.getByText(place, { exact: true })).toHaveCount(0);
    }
  });
});

test.describe("the picker (AC-2)", () => {
  test("ticks Malaysia for states, searches countries otherwise, and works from the keyboard", async ({
    page,
  }) => {
    await signIn(page, "sara@example.com", "password123", "?next=%2Fme");
    await page.goto("/en/me");
    const picker = en.location.picker;
    const trigger = page.getByRole("button", { name: picker.label });
    const tick = page.getByRole("checkbox", { name: picker.inMalaysia });
    await expect(trigger).toContainText("Kuala Lumpur");
    await expect(tick).toBeChecked();

    // Ticked: 13 states and 3 territories, and no search box.
    await trigger.click();
    const list = page.getByRole("listbox", { name: picker.listStates });
    await expect(list).toBeFocused();
    await expect(page.getByRole("combobox")).toHaveCount(0);
    await expect(list.getByRole("option")).toHaveCount(16);
    await expect(list.getByRole("option", { name: "Singapore" })).toHaveCount(
      0,
    );

    // Arrow keys and Enter pick. Penang is the 7th row.
    for (let i = 0; i < 6; i += 1) await list.press("ArrowDown");
    await list.press("Enter");
    await expect(trigger).toContainText("Penang");

    // Escape closes the list and gives focus back, saving nothing.
    await trigger.click();
    await page.getByRole("listbox").press("Escape");
    await expect(page.getByRole("listbox")).toHaveCount(0);
    await expect(trigger).toBeFocused();

    // Unticked: the pick starts over, and countries are searched.
    await tick.uncheck();
    await expect(trigger).toContainText(picker.placeholderCountry);
    await trigger.click();
    const search = page.getByRole("combobox", { name: picker.searchCountry });
    await expect(search).toBeFocused();
    await expect(
      page.getByRole("option", { name: "Malaysia", exact: true }),
    ).toHaveCount(0);
    await search.fill("zzzzzz");
    await expect(page.getByText(/No country matches/)).toContainText("zzzzzz");
    await search.fill("japan");
    await search.press("Enter");
    await expect(trigger).toContainText("Japan");
    await expect(search).toHaveCount(0);

    // Ticking again clears the country, so a state never joins another country.
    await tick.check();
    await expect(trigger).toContainText(picker.placeholderState);
  });
});

test.describe("a member with no location", () => {
  const made: string[] = [];

  test.afterEach(async () => {
    for (const email of made.splice(0)) await deleteUserByEmail(email);
  });

  async function newMember(
    testInfo: { project: { name: string } },
    tag: string,
  ) {
    const letters = testInfo.project.name.toLowerCase().replace(/[^a-z]/g, "");
    const email = `e2e${Date.now()}${tag}${letters}@example.com`;
    const { error } = await adminClient().auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: "Mei E2E" },
    });
    if (error) throw error;
    made.push(email);
    return email;
  }

  test.beforeEach(() => {
    test.skip(
      process.env.E2E_REGISTER !== "1",
      "creates a real account: needs the local Supabase stack",
    );
  });

  test("meets the step, is held there on member pages, picks, and carries on (AC-4 to 7)", async ({
    page,
  }, testInfo) => {
    const email = await newMember(testInfo, "gate");
    await signIn(page, email, password, "?next=%2Fme");
    await expect(page).toHaveURL(/\/en\/location\?next=%2Fme$/);
    await expect(
      page.getByRole("heading", { name: en.location.step.heading }),
    ).toBeVisible();
    await noSidewaysScroll(page);

    // The public pages stay open; the member pages send them back.
    await page.goto("/en/shelf");
    await expect(page).toHaveURL(/\/en\/shelf$/);
    await page.goto("/en/me");
    await expect(page).toHaveURL(/\/en\/location\?next=%2Fme$/);

    // No pick: the error shows and nothing is saved.
    await page.getByRole("button", { name: en.location.step.submit }).click();
    await expect(
      page.getByText(en.auth.fieldErrors.locationRequired),
    ).toBeVisible();

    await pickPlace(page, en, "Singapore", "singa");
    await page.getByRole("button", { name: en.location.step.submit }).click();
    await expect(page).toHaveURL(/\/en\/me$/, { timeout: 30_000 });
    await expect(
      page.getByRole("button", { name: en.location.picker.label }),
    ).toContainText("Singapore");

    // Moving to Penang saves a state, and the page still opens without a hop.
    await pickPlace(page, en, "Penang");
    await page.getByRole("button", { name: en.location.me.save }).click();
    await expect(page.getByText(en.location.me.saved)).toBeVisible();
    await page.goto("/en/me");
    await expect(page).toHaveURL(/\/en\/me$/);
    await expect(
      page.getByRole("button", { name: en.location.picker.label }),
    ).toContainText("Penang");
  });

  test("is sent to the step by the Own button, and comes back to the game (AC-6)", async ({
    page,
  }, testInfo) => {
    const email = await newMember(testInfo, "own");
    await signIn(page, email, password, "?next=%2Fshelf");
    await page.goto("/en/shelf");
    await page.goto("/en/games/1");
    const own = page.getByRole("button", { name: en.game.dock.own });
    await expect(own).toBeEnabled({ timeout: 30_000 });
    await own.click();
    await expect(page).toHaveURL(/\/en\/location\?next=%2Fgames%2F1$/, {
      timeout: 30_000,
    });
    await pickPlace(page, en, "Japan", "jap");
    await page.getByRole("button", { name: en.location.step.submit }).click();
    await expect(page).toHaveURL(/\/en\/games\/1$/, { timeout: 30_000 });
  });

  test("the step reads in Chinese and does not scroll sideways (AC-11)", async ({
    page,
  }, testInfo) => {
    const email = await newMember(testInfo, "zh");
    await page.goto("/zh/sign-in");
    const submit = page.locator("form button[type=submit]");
    await expect(submit).toBeEnabled({ timeout: 30_000 });
    await page.getByLabel(zh.auth.fields.identifier).fill(email);
    await page
      .getByLabel(zh.auth.fields.password, { exact: true })
      .fill(password);
    await submit.click();
    await expect(page).toHaveURL(/\/zh\/location$/, { timeout: 30_000 });
    await expect(
      page.getByRole("heading", { name: zh.location.step.heading }),
    ).toBeVisible();
    await noSidewaysScroll(page);

    // The state list reads in Chinese.
    await pickPlace(page, zh, zh.location.states.penang);
    await page.getByRole("button", { name: zh.location.step.submit }).click();
    await expect(page).toHaveURL(/\/zh$/, { timeout: 30_000 });
  });
});
