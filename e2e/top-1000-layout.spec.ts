import { expect, test } from "@playwright/test";

// Spec 0024, AC-5: switching List and Grid keeps the page where it is.

for (const layout of ["Grid", "List"] as const) {
  test(`picking ${layout} does not move the page`, async ({ page }) => {
    await page.context().addCookies([
      {
        name: "top-1000-layout",
        value: layout === "Grid" ? "list" : "grid",
        url: "http://localhost:3000",
      },
    ]);
    await page.goto("/en/top-1000");

    // Scroll place, and where the picker sits on screen.
    const measure = () =>
      page.evaluate(() => ({
        y: window.scrollY,
        top:
          document
            .querySelector('[role="group"][aria-label="Top 1000 layout"]')
            ?.getBoundingClientRect().top ?? -1,
      }));

    const picker = page.getByRole("group", { name: "Top 1000 layout" });
    const button = picker.getByRole("button", { name: layout });
    await expect(button).toBeVisible();
    // Wait for the first page of rows, so the list has its real height.
    await expect(page.locator("[data-game-id]").first()).toBeVisible();

    // Scroll a little, so the picker is not at the very top of the screen.
    await page.evaluate(() => window.scrollBy(0, 60));
    const before = await measure();

    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    // Let the layout settle (images, fonts) before measuring.
    await page.waitForTimeout(500);

    const after = await measure();

    expect(after.y).toBeGreaterThan(0);
    expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(after.top - before.top)).toBeLessThanOrEqual(1);
  });
}
