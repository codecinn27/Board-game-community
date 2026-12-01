import { expect, test } from "@playwright/test";

// Spec 0007, AC-1 to AC-6, AC-16.

const order = [
  "Ark Nova",
  "Azul",
  "Cascadia",
  "Codenames",
  "Dixit",
  "Just One",
  "Magical Athlete",
  "SETI",
  "Splendor",
  "Ticket to Ride",
  "Wingspan",
  "三国杀",
];

const copy = {
  en: {
    count: "12 games",
    all: "All games",
    owner: "By owner",
    members: ["Arif", "Jun", "Mei", "Sara"],
    counts: ["5 games", "5 games", "5 games", "6 games"],
    owners: "4 owners",
    players: "1 to 4 players",
    minutes: "40 to 160 minutes",
  },
  zh: {
    count: "12 款游戏",
    all: "全部游戏",
    owner: "按主人",
    members: ["Arif", "Jun", "Mei", "Sara"],
    counts: ["5 款游戏", "5 款游戏", "5 款游戏", "6 款游戏"],
    owners: "4 位主人",
    players: "1 到 4 位玩家",
    minutes: "40 到 160 分钟",
  },
} as const;

function columns(width: number) {
  if (width >= 1280) return 10;
  if (width >= 768) return 6;
  if (width >= 640) return 3;
  return 2;
}

for (const locale of ["en", "zh"] as const) {
  const t = copy[locale];

  test.describe(`shelf in ${locale}`, () => {
    test("lists 12 games A to Z with the count and the switch", async ({
      page,
    }) => {
      await page.goto(`/${locale}/shelf`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      await expect(page.getByText(t.count)).toBeVisible();

      const cards = page.locator("main ul > li a");
      await expect(cards).toHaveCount(12);
      const names = await cards.evaluateAll((links) =>
        links.map((a) => a.querySelector("span.line-clamp-2")?.textContent),
      );
      expect(names).toEqual(order);
      await expect(cards.first()).toHaveAttribute(
        "href",
        new RegExp(`^/${locale}/games/[0-9]+$`),
      );

      const seti = page.getByRole("link", { name: /SETI/ });
      await expect(seti).toContainText(t.players);
      await expect(seti).toContainText(t.minutes);
      await expect(page.getByRole("link", { name: /Wingspan/ })).toContainText(
        t.owners,
      );
    });

    test("uses the right number of columns, with tall tap targets and no page scroll", async ({
      page,
    }) => {
      await page.goto(`/${locale}/shelf`);
      const width = page.viewportSize()?.width ?? 0;

      const tops = await page
        .locator("main ul > li")
        .evaluateAll((items) =>
          items.map((li) => Math.round(li.getBoundingClientRect().top)),
        );
      expect(tops.filter((top) => top === tops[0])).toHaveLength(
        columns(width),
      );

      const heights = await page
        .locator("main ul > li a, main nav a")
        .evaluateAll((links) =>
          links.map((a) => a.getBoundingClientRect().height),
        );
      for (const height of heights) expect(height).toBeGreaterThanOrEqual(44);

      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });

    test("switches to By owner and back through the URL", async ({ page }) => {
      await page.goto(`/${locale}/shelf`);
      const nav = page.locator("main nav");
      await expect(nav.getByRole("link", { name: t.all })).toHaveAttribute(
        "aria-current",
        "page",
      );

      await nav.getByRole("link", { name: t.owner }).click();
      await expect(page).toHaveURL(
        new RegExp(`/${locale}/shelf[?]view=owner$`),
      );
      await expect(page.getByText(t.count)).toBeVisible();
      await expect(page.locator("main h2")).toHaveText(t.members);
      for (const count of new Set(t.counts)) {
        await expect(page.getByText(count).first()).toBeVisible();
      }
      await expect(nav.getByRole("link", { name: t.owner })).toHaveAttribute(
        "aria-current",
        "page",
      );

      await nav.getByRole("link", { name: t.all }).click();
      await expect(page.locator("main ul > li")).toHaveCount(12);
    });

    test("By owner rows scroll inside themselves, not the page", async ({
      page,
    }) => {
      await page.goto(`/${locale}/shelf?view=owner`);
      await expect(page.locator("main h2")).toHaveCount(4);

      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);

      const sara = page.locator("main section").filter({ hasText: "Sara" });
      await expect(sara.locator("ul > li")).toHaveCount(6);
    });

    test("an unknown or repeated view shows All games", async ({ page }) => {
      for (const query of ["view=x", "view=owner&view=owner"]) {
        await page.goto(`/${locale}/shelf?${query}`);
        await expect(page.locator("main ul > li")).toHaveCount(12);
        await expect(
          page.locator("main nav").getByRole("link", { name: t.all }),
        ).toHaveAttribute("aria-current", "page");
      }
    });

    test("focus rings show on a card", async ({ page }) => {
      await page.goto(`/${locale}/shelf`);
      const card = page.locator("main ul > li a").first();
      await card.focus();
      await page.keyboard.press("Tab");
      await page.keyboard.press("Shift+Tab");
      const shadow = await card.evaluate((a) => getComputedStyle(a).boxShadow);
      expect(shadow).not.toBe("none");
    });
  });
}

// Spec 0007 amendment, the layout picker: AC-17 to AC-21.

const layouts = {
  en: {
    group: "Shelf layout",
    sorted: "A to Z",
    names: ["Grid", "Compact", "List", "Covers only"],
  },
  zh: {
    group: "排列方式",
    sorted: "按名称排序",
    names: ["网格", "紧凑", "列表", "仅封面"],
  },
} as const;

const layoutValues = ["grid", "compact", "list", "covers"] as const;

/** Columns per layout at the two test widths (AC-20). */
const layoutColumns = {
  grid: { phone: 2, desktop: 10 },
  compact: { phone: 3, desktop: 12 },
  list: { phone: 1, desktop: 3 },
  covers: { phone: 4, desktop: 12 },
} as const;

for (const locale of ["en", "zh"] as const) {
  const l = layouts[locale];

  test.describe(`shelf layouts in ${locale}`, () => {
    test("the picker shows four layouts, Grid first pressed, 44px each", async ({
      page,
    }) => {
      await page.goto(`/${locale}/shelf`);
      const group = page.getByRole("group", { name: l.group });
      const buttons = group.getByRole("button");

      await expect(buttons).toHaveCount(4);
      for (const [i, name] of l.names.entries()) {
        await expect(buttons.nth(i)).toHaveAccessibleName(name);
      }
      await expect(
        group.getByRole("button", { name: l.names[0] }),
      ).toHaveAttribute("aria-pressed", "true");
      await expect(page.getByText(l.sorted, { exact: true })).toBeVisible();
      await expect(page.locator("main ul[data-layout]")).toHaveAttribute(
        "data-layout",
        "grid",
      );

      for (const box of await buttons.evaluateAll((els) =>
        els.map((el) => el.getBoundingClientRect()),
      )) {
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
      }
    });

    test("a pick switches in place, keeps the URL and scroll, and survives a reload", async ({
      page,
    }) => {
      const requests: string[] = [];
      await page.goto(`/${locale}/shelf`);
      const url = page.url();
      await page.evaluate(() => {
        (window as unknown as { marker: number }).marker = 1;
        window.scrollTo(0, 120);
      });
      const scrolled = await page.evaluate(() => window.scrollY);
      page.on("request", (r) => requests.push(r.url()));

      await page
        .getByRole("group", { name: l.group })
        .getByRole("button", { name: l.names[2] })
        .click();

      await expect(page.locator("main ul[data-layout]")).toHaveAttribute(
        "data-layout",
        "list",
      );
      expect(page.url()).toBe(url);
      expect(
        await page.evaluate(
          () => (window as unknown as { marker?: number }).marker,
        ),
      ).toBe(1);
      expect(await page.evaluate(() => window.scrollY)).toBe(scrolled);
      expect(requests.filter((r) => r.includes("/shelf"))).toEqual([]);

      const cookie = (await page.context().cookies()).find(
        (c) => c.name === "shelf-layout",
      );
      expect(cookie?.value).toBe("list");
      expect(cookie?.path).toBe("/");
      expect(cookie?.sameSite).toBe("Lax");

      // The first HTML already has List: no flash of Grid.
      const html = await (await page.request.get(url)).text();
      expect(html).toContain('data-layout="list"');
      await page.reload();
      await expect(page.locator("main ul[data-layout]")).toHaveAttribute(
        "data-layout",
        "list",
      );

      // The other language uses the same choice.
      const other = locale === "en" ? "zh" : "en";
      await page.goto(`/${other}/shelf`);
      await expect(page.locator("main ul[data-layout]")).toHaveAttribute(
        "data-layout",
        "list",
      );
    });

    test("the picker is hidden in By owner", async ({ page }) => {
      await page.goto(`/${locale}/shelf?view=owner`);
      await expect(page.locator("main h2").first()).toBeVisible();
      await expect(page.getByRole("group", { name: l.group })).toHaveCount(0);
    });

    for (const layout of layoutValues) {
      test(`${layout}: columns, no overflow, every card a link`, async ({
        page,
        context,
        baseURL,
      }, testInfo) => {
        await context.addCookies([
          { name: "shelf-layout", value: layout, url: baseURL ?? "" },
        ]);
        await page.goto(`/${locale}/shelf`);
        const list = page.locator("main ul[data-layout]");
        await expect(list).toHaveAttribute("data-layout", layout);

        const cards = list.locator("> li a");
        await expect(cards).toHaveCount(12);
        const names = await cards.evaluateAll((links) =>
          links.map((a) => a.querySelector("span.line-clamp-2")?.textContent),
        );
        expect(names).toEqual(order);
        // In Covers the name is visually hidden but still names the link.
        await expect(
          page.getByRole("link", { name: "SETI", exact: true }),
        ).toHaveCount(layout === "covers" ? 1 : 0);

        const size = testInfo.project.name.startsWith("phone")
          ? "phone"
          : "desktop";
        const tops = await list
          .locator("> li")
          .evaluateAll((items) =>
            items.map((li) => Math.round(li.getBoundingClientRect().top)),
          );
        expect(tops.filter((top) => top === tops[0])).toHaveLength(
          layoutColumns[layout][size],
        );

        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);

        // No name or fact sticks out of its card.
        const spills = await cards.evaluateAll((links) =>
          links.flatMap((a) => {
            const edge = a.getBoundingClientRect().right + 1;
            return (
              [...a.querySelectorAll("span")]
                .filter((s) => s.getClientRects().length > 0)
                .filter(
                  (s) =>
                    s.getBoundingClientRect().right > edge ||
                    s.scrollWidth > s.clientWidth + 1,
                )
                // Visually hidden text (sr-only) is 1px wide on purpose.
                .filter((s) => s.getBoundingClientRect().width > 1)
                .map((s) => s.textContent)
            );
          }),
        );
        expect(spills).toEqual([]);

        const heights = await cards.evaluateAll((links) =>
          links.map((a) => a.getBoundingClientRect().height),
        );
        for (const height of heights) expect(height).toBeGreaterThanOrEqual(44);
      });
    }
  });
}
