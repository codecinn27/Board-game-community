import { expect, test, type Page } from "@playwright/test";
import en from "../messages/en.json";
import zh from "../messages/zh.json";

// Spec 0022. Reads only. The contact values come from the env, or from the
// stand ins in playwright.config.ts.

const email = process.env.REPORT_EMAIL ?? "";
const digits = (process.env.REPORT_WHATSAPP ?? "").replace(/\D/g, "");

async function openMenu(page: Page, label: string) {
  const button = page.getByRole("banner").getByRole("button", { name: label });
  // Wait for hydration: a click before it does nothing.
  await expect(async () => {
    await button.click();
    await expect(page.getByRole("menu")).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 30_000 });
  return button;
}

const messageFor = (template: string, url: string) =>
  template.replace("{url}", url);

for (const [locale, messages] of [
  ["en", en],
  ["zh", zh],
] as const) {
  test(`the links hold the page address in ${locale} (AC-2 to 4, 7)`, async ({
    page,
  }) => {
    const report = messages.shell.report;
    await page.goto(`/${locale}/shelf?q=cat`);
    await openMenu(page, report.label);
    await expect(page.getByRole("menu")).toContainText(report.heading);
    const message = messageFor(report.message, page.url());

    const mail = page.locator('[role="menuitem"][href^="mailto:"]');
    await expect(mail).toContainText(report.email);
    await expect(mail).toContainText(email);
    const href = new URL((await mail.getAttribute("href")) ?? "");
    expect(href.pathname).toBe(email);
    expect(href.searchParams.get("subject")).toBe(report.subject);
    expect(href.searchParams.get("body")).toBe(message);

    const chat = page.getByRole("menuitem", { name: report.whatsapp });
    await expect(chat).toHaveAttribute("target", "_blank");
    await expect(chat).toHaveAttribute("rel", "noopener noreferrer");
    const chatHref = new URL((await chat.getAttribute("href")) ?? "");
    expect(chatHref.origin + chatHref.pathname).toBe(`https://wa.me/${digits}`);
    expect(chatHref.searchParams.get("text")).toBe(message);

    await expect(
      page.getByRole("menuitem", { name: report.copy }),
    ).toBeVisible();
    for (const item of await page.getByRole("menuitem").all()) {
      expect((await item.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    }
  });
}

test("copy says so, and falls back to the address (AC-5)", async ({
  page,
  context,
}) => {
  const report = en.shell.report;
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en");
  await openMenu(page, report.label);
  await page.getByRole("menuitem", { name: report.copy }).click();
  await expect(page.getByText(report.copied)).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(email);
  await expect(page.getByText(report.copied)).toBeHidden();

  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error("denied"));
  });
  await openMenu(page, report.label);
  await page.getByRole("menuitem", { name: report.copy }).click();
  await expect(
    page.getByText(report.copyFailed.replace("{email}", email)),
  ).toBeVisible();
});

test("the keyboard opens and closes the menu, and the header fits (AC-1, 2)", async ({
  page,
}, testInfo) => {
  const report = en.shell.report;
  await page.goto("/en");
  const button = await openMenu(page, report.label);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toBeHidden();
  await expect(button).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");

  const box = await button.boundingBox();
  expect(box?.height).toBeGreaterThanOrEqual(44);
  expect(box?.width).toBeGreaterThanOrEqual(44);
  const phone = testInfo.project.name.startsWith("phone");
  if (phone) expect(box?.width).toBe(44);
  await expect(button.getByText(report.short, { exact: true })).toBeVisible({
    visible: !phone,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    ),
  ).toBeLessThanOrEqual(0);
});
