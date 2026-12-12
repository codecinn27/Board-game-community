import { createClient } from "@supabase/supabase-js";
import { expect, test, type Browser, type Page } from "@playwright/test";
import en from "../messages/en.json";
import { adminClient } from "./support/admin";

// Spec 0016. It changes the shared invite code and the super admin role, so it
// runs only on request, alone, against the local Supabase stack:
//   E2E_COMMUNITY=1 pnpm test:e2e community --workers=1
// It puts the local code and any previous super admin back afterwards.

const LOCAL_CODE = process.env.E2E_INVITE_CODE ?? "local-invite-code-1234";
const PASSWORD = "e2e-password-1";
const t = en.admin.community;

test.skip(
  process.env.E2E_COMMUNITY !== "1",
  "changes the invite code: needs the local Supabase stack",
);
test.describe.configure({ mode: "serial" });

type Account = { id: string; email: string; username: string };
type Role = "member" | "admin" | "super_admin";

const accounts: Record<"boss" | "admin" | "member", Account> = {
  boss: { id: "", email: "", username: "" },
  admin: { id: "", email: "", username: "" },
  member: { id: "", email: "", username: "" },
};
let previousBoss: string | null = null;

async function setRole(id: string, role: Role) {
  const { error } = await adminClient()
    .from("profiles")
    .update({ role })
    .eq("id", id);
  if (error) throw error;
}

test.beforeAll(async ({}, testInfo) => {
  const admin = adminClient();
  const letters = testInfo.project.name.toLowerCase().replace(/[^a-z]/g, "");
  const stamp = Date.now();
  for (const [key, account] of Object.entries(accounts)) {
    account.email = `e2e${stamp}${key}${letters}@example.com`;
    account.username = `${key}${stamp % 1_000_000_000}`;
    const { data, error } = await admin.auth.admin.createUser({
      email: account.email,
      password: PASSWORD,
      email_confirm: true,
      user_metadata: {
        username: account.username,
        full_name: account.username,
        // A member with no location would be sent to the step (spec 0019).
        location_country: "MY",
        location_state: "penang",
      },
    });
    if (error) throw error;
    account.id = data.user.id;
  }
  const { data } = await admin
    .from("profiles")
    .select("id")
    .eq("role", "super_admin")
    .maybeSingle();
  previousBoss = data?.id ?? null;
  if (previousBoss) await setRole(previousBoss, "admin");
  await setRole(accounts.boss.id, "super_admin");
  await setRole(accounts.admin.id, "admin");
});

test.afterAll(async () => {
  // Only the super admin may write the code, so sign in as them to restore it.
  const client = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  await client.auth.signInWithPassword({
    email: accounts.boss.email,
    password: PASSWORD,
    options: { captchaToken: "XXXX.DUMMY.TOKEN.XXXX" },
  });
  const { error } = await client.rpc("set_invite_code", {
    new_code: LOCAL_CODE,
  });
  const admin = adminClient();
  for (const account of Object.values(accounts)) {
    await admin.auth.admin.deleteUser(account.id);
  }
  if (previousBoss) await setRole(previousBoss, "super_admin");
  if (error) throw error;
});

async function noSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

async function waitForSecurityCheck(page: Page) {
  await expect(page.locator("form button[type=submit]")).toBeEnabled({
    timeout: 20_000,
  });
}

async function signedIn(browser: Browser, account: Account): Promise<Page> {
  const context = await browser.newContext({
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();
  await page.goto("/en/sign-in");
  await page.getByLabel("Username or email").fill(account.username);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await waitForSecurityCheck(page);
  await page
    .getByRole("button", { name: "Sign in", exact: true })
    .last()
    .click();
  await expect(page).toHaveURL(/\/en$/, { timeout: 20_000 });
  return page;
}

async function tryCode(page: Page, code: string) {
  await page.context().clearCookies();
  await page.goto("/en/sign-in?mode=register");
  await page.getByLabel(en.auth.fields.inviteCode).fill(code);
  await waitForSecurityCheck(page);
  await page.getByRole("button", { name: en.auth.invite.submit }).click();
}

test("guests and members see neither the page nor the code (AC-3)", async ({
  browser,
  page,
}) => {
  await page.goto("/en/admin/community");
  await expect(page.getByText(en.common.notFound.title)).toBeVisible();
  await expect(page.getByTestId("invite-code")).toHaveCount(0);

  const member = await signedIn(browser, accounts.member);
  await member.goto("/en/me");
  await expect(
    member.getByRole("link", { name: en.auth.me.privacy }),
  ).toBeVisible();
  await expect(
    member.getByRole("link", { name: en.auth.me.community }),
  ).toHaveCount(0);
  await member.goto("/en/admin/community");
  await expect(member.getByText(en.common.notFound.title)).toBeVisible();
  await member.context().close();
});

test("an admin sees the code and the copy buttons only (AC-3, 4)", async ({
  browser,
}) => {
  const page = await signedIn(browser, accounts.admin);
  await page.goto("/en/me");
  await page.getByRole("link", { name: en.auth.me.community }).click();
  await expect(page.getByTestId("invite-code")).toHaveText(LOCAL_CODE);
  await page.getByRole("button", { name: t.code.copyCode }).click();
  await expect(page.getByText(t.code.copied)).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    LOCAL_CODE,
  );
  await expect(
    page.getByRole("heading", { name: t.change.heading }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: t.members.heading }),
  ).toHaveCount(0);
  await noSidewaysScroll(page);
  await page.context().close();
});

test("the super admin changes the code, shares it, and removes it (AC-4 to 8)", async ({
  browser,
  page: guest,
}) => {
  const page = await signedIn(browser, accounts.boss);
  await page.goto("/en/admin/community");

  await page.getByRole("button", { name: t.change.generate }).click();
  const field = page.getByLabel(t.change.label);
  const code = await field.inputValue();
  expect(code).toMatch(/^[a-z2-9]{10}$/);
  // Generate only fills the field.
  await expect(page.getByTestId("invite-code")).toHaveText(LOCAL_CODE);
  await page.getByRole("button", { name: t.change.save }).click();
  await expect(page.getByText(t.change.saved)).toBeVisible();
  await expect(page.getByTestId("invite-code")).toHaveText(code);
  await noSidewaysScroll(page);

  await tryCode(guest, LOCAL_CODE);
  await expect(guest.locator("main").getByRole("alert")).toContainText(
    "not right",
  );
  await tryCode(guest, code.toUpperCase());
  await expect(guest.getByLabel("Display name")).toBeVisible();

  await page.getByRole("button", { name: t.code.copyLink }).click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toContain(`/en/sign-in?mode=register#invite=${code}`);
  await guest.context().clearCookies();
  await guest.goto("about:blank");
  const { pathname, search, hash } = new URL(link);
  await guest.goto(pathname + search + hash);
  await expect(guest.getByLabel(en.auth.fields.inviteCode)).toHaveValue(code);
  await expect(guest).toHaveURL(/\/en\/sign-in\?mode=register$/);
  await waitForSecurityCheck(guest);
  await guest.getByRole("button", { name: en.auth.invite.submit }).click();
  await expect(guest.getByLabel("Display name")).toBeVisible();

  await page.getByRole("button", { name: t.change.remove }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: t.change.remove })
    .click();
  await expect(page.getByText(t.code.openTitle)).toBeVisible();
  await guest.context().clearCookies();
  await guest.goto("/en/sign-in?mode=register");
  await expect(guest.getByLabel("Display name")).toBeVisible();
  await expect(guest.getByLabel(en.auth.fields.inviteCode)).toHaveCount(0);

  await page.getByLabel(t.change.label).fill(LOCAL_CODE);
  await page.getByRole("button", { name: t.change.save }).click();
  await expect(page.getByTestId("invite-code")).toHaveText(LOCAL_CODE);
  await page.context().close();
});

test("promoting and demoting shows and hides the Review tab (AC-11, 12)", async ({
  browser,
}) => {
  const boss = await signedIn(browser, accounts.boss);
  const member = await signedIn(browser, accounts.member);
  const reviewTab = member.getByRole("link", { name: "Review", exact: true });
  await expect(reviewTab).toHaveCount(0);

  await boss.goto("/en/admin/community");
  await boss.getByLabel(t.members.searchLabel).fill(accounts.boss.email);
  await boss.getByRole("button", { name: t.members.search }).click();
  const rows = boss.locator("main li");
  await expect(rows).toHaveCount(1);
  // The super admin's own row has no buttons.
  await expect(rows.getByRole("button")).toHaveCount(0);

  await boss.getByLabel(t.members.searchLabel).fill(accounts.member.email);
  await boss.getByRole("button", { name: t.members.search }).click();
  await expect(rows).toContainText(accounts.member.email);
  await expect(rows).toHaveCount(1);
  await rows.getByRole("button").click();
  await boss
    .getByRole("dialog")
    .getByRole("button", { name: t.members.makeAdmin })
    .click();
  await expect(rows).toContainText(t.members.removeAdmin);
  await noSidewaysScroll(boss);

  await member.goto("/en/shelf");
  await expect(reviewTab.first()).toBeVisible();

  await rows.getByRole("button").click();
  await boss
    .getByRole("dialog")
    .getByRole("button", { name: t.members.removeAdmin })
    .click();
  await expect(rows).toContainText(t.members.makeAdmin);
  await member.goto("/en/shelf");
  await expect(member.getByRole("link", { name: "Me" }).first()).toBeVisible();
  await expect(reviewTab).toHaveCount(0);

  await boss.getByLabel(t.members.searchLabel).fill("nobody-matches-this");
  await boss.getByRole("button", { name: t.members.search }).click();
  await expect(boss.getByText(t.members.empty)).toBeVisible();

  await boss.goto("/zh/admin/community");
  await expect(boss.getByTestId("invite-code")).toBeVisible();
  await noSidewaysScroll(boss);
  await boss.context().close();
  await member.context().close();
});
