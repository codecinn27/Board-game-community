import { expect, type Page, test } from "@playwright/test";

// Spec 0007, AC-1 to AC-4. The search and filter checks are at the end.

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
    owners: "4 owners",
    players: "1 to 4 players",
    minutes: "40 to 160 minutes",
  },
  zh: {
    count: "12 款游戏",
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
    test("lists 12 games A to Z with the count", async ({ page }) => {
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
        .locator("main ul > li a")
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

// Spec 0021, search and filters. These read what is on the shelf, so they pass
// on any data with at least two games.

const filterCopy = {
  en: {
    search: "Search by name",
    filters: /^Filters/,
    title: "Filters",
    owner: "Type an owner name",
    fewest: "Fewest players",
    show: /^Show [\d,]+ games?$/,
    clearAll: "Clear all",
    none: "No games match",
    longest: "Longest game",
    of: /^[\d,]+ of [\d,]+ games?$/,
    count: /^[\d,]+ games?$/,
    button: "Filters",
    allOwners: "All owners",
    removeAll: "Remove All owners",
    unowned: "No owned games match",
    searchAll: "Search all games",
  },
  zh: {
    search: "搜索游戏名称",
    filters: /^筛选/,
    title: "筛选",
    owner: "输入主人名字",
    fewest: "最少人数",
    show: /^查看 [\d,]+ 款游戏$/,
    clearAll: "全部清除",
    none: "没有符合的游戏",
    longest: "最长时长",
    of: /^[\d,]+ 款游戏中的 [\d,]+ 款$/,
    count: /^[\d,]+ 款游戏$/,
    button: "筛选",
    allOwners: "所有主人",
    removeAll: "移除 所有主人",
    unowned: "没有符合的已拥有游戏",
    searchAll: "搜索全部游戏",
  },
} as const;

const visibleCards = (page: Page) =>
  page.locator("main ul[data-layout] > li:not([hidden])");

/** The search params of the address, as a plain object. */
const query = (page: Page) =>
  Object.fromEntries(new URL(page.url()).searchParams);

async function openShelf(page: Page, path: string) {
  await page.goto(path);
  await expect(visibleCards(page).first()).toBeAttached();
  // The address wins on mount, so wait for the page to be live.
  await page.waitForLoadState("networkidle");
}

async function firstName(page: Page) {
  const name = await visibleCards(page)
    .first()
    .locator("span.line-clamp-2")
    .textContent();
  if (!name) throw new Error("the first card has no name");
  return name;
}

for (const locale of ["en", "zh"] as const) {
  const f = filterCopy[locale];

  test.describe(`shelf search and filters in ${locale}`, () => {
    const panel = (page: Page) => page.getByRole("dialog", { name: f.title });
    const filtersButton = (page: Page) =>
      page.locator("main").getByRole("button", { name: f.filters });

    test("typing narrows at once and lands in the address", async ({
      page,
    }) => {
      await openShelf(page, `/${locale}/shelf?utm_source=chat`);
      const total = await visibleCards(page).count();
      const name = await firstName(page);
      const box = page.getByRole("searchbox", { name: f.search });

      await box.fill(name);
      await expect(visibleCards(page).first()).toContainText(name);
      expect(await visibleCards(page).count()).toBeLessThan(total);
      await expect(page.locator("main [role=status]")).toHaveText(f.of);
      await expect.poll(() => query(page).q).toBe(name);
      expect(query(page).utm_source).toBe("chat");

      await box.fill("qqqzzzxxx");
      await expect(page.getByText(f.none)).toBeVisible();
      await expect(visibleCards(page)).toHaveCount(0);
      await page.getByRole("button", { name: f.clearAll }).first().click();
      await expect(visibleCards(page)).toHaveCount(total);
      await expect.poll(() => query(page)).toEqual({ utm_source: "chat" });
    });

    test("a shared address is filtered in the first HTML", async ({ page }) => {
      const url = `/${locale}/shelf?q=qqqzzzxxx&players=zero&time=90-30`;
      const html = await (await page.request.get(url)).text();
      expect(html).toContain('<li hidden="">');
      expect(html).toContain(f.none);

      await openShelf(page, `/${locale}/shelf?view=owner`);
      await expect(page.getByRole("searchbox", { name: f.search })).toHaveValue(
        "",
      );
      // The plain shelf: the "All owners" default and nothing else.
      await expect(
        page.locator("main").getByRole("button", { name: f.removeAll }),
      ).toBeVisible();
      await expect(page.getByRole("button", { name: f.clearAll })).toHaveCount(
        0,
      );

      // Every game, with no card hidden, already in the first HTML (AC-24).
      const all = await (
        await page.request.get(`/${locale}/shelf?games=all`)
      ).text();
      expect(all).not.toContain('<li hidden="">');
    });

    test("opens on owned games, and All owners can be removed and brought back", async ({
      page,
    }) => {
      await openShelf(page, `/${locale}/shelf?utm_source=chat`);
      const status = page.locator("main [role=status]");
      await expect(status).toHaveText(f.of);
      await expect(filtersButton(page)).toHaveText(f.button);
      await expect(page.getByRole("button", { name: f.clearAll })).toHaveCount(
        0,
      );
      const owned = await visibleCards(page).count();

      await page
        .locator("main")
        .getByRole("button", { name: f.removeAll })
        .click();
      await expect
        .poll(() => query(page))
        .toEqual({ games: "all", utm_source: "chat" });
      await expect(status).toHaveText(f.count);
      await expect(page.locator("main ul > li[hidden]")).toHaveCount(0);
      expect(await visibleCards(page).count()).toBeGreaterThanOrEqual(owned);
      await expect(filtersButton(page)).toHaveText(f.button);

      await page.getByRole("button", { name: f.clearAll }).click();
      await expect.poll(() => query(page)).toEqual({ utm_source: "chat" });
      await expect(visibleCards(page)).toHaveCount(owned);
      await expect(status).toHaveText(f.of);
    });

    test("the owner list starts with All owners", async ({ page }) => {
      await openShelf(page, `/${locale}/shelf`);
      await filtersButton(page).click();
      const box = panel(page).getByRole("combobox", { name: f.owner });
      const options = panel(page).getByRole("option");
      const allRow = options.first();
      const firstOwner = options.nth(1);
      const close = async () => {
        await page.keyboard.press("Escape");
        await page.keyboard.press("Escape");
        await expect(panel(page)).toBeHidden();
      };

      await box.click();
      await expect(allRow).toContainText(f.allOwners);
      await expect(allRow).toHaveAttribute("aria-selected", "true");
      // A named owner replaces the default...
      await firstOwner.click();
      await expect(allRow).toHaveAttribute("aria-selected", "false");
      await expect(
        panel(page).getByRole("button", { name: f.removeAll }),
      ).toHaveCount(0);
      // ...and removing the last one shows every game (AC-20).
      await firstOwner.click();
      await close();
      await expect.poll(() => query(page)).toEqual({ games: "all" });

      // Choosing the row turns the default back on (AC-21).
      await filtersButton(page).click();
      await box.click();
      await allRow.click();
      await expect(allRow).toHaveAttribute("aria-selected", "true");
      await close();
      await expect.poll(() => query(page)).toEqual({});
    });

    test("a search that only finds unowned games offers Search all games", async ({
      page,
    }) => {
      await openShelf(page, `/${locale}/shelf`);
      // A game the default hides whose name no shown game contains.
      const name = await page.evaluate(() => {
        const items = [
          ...document.querySelectorAll("main ul[data-layout] > li"),
        ];
        const nameOf = (li: Element) =>
          li.querySelector("span.line-clamp-2")?.textContent?.trim() ?? "";
        const shown = items
          .filter((li) => !li.hasAttribute("hidden"))
          .map((li) => nameOf(li).toLowerCase());
        return (
          items
            .filter((li) => li.hasAttribute("hidden"))
            .map(nameOf)
            .find(
              (n) =>
                n !== "" &&
                n.length <= 100 &&
                !shown.some((s) => s.includes(n.toLowerCase())),
            ) ?? null
        );
      });
      test.skip(name === null, "every game on this shelf has an owner");
      if (name === null) return;

      await page.getByRole("searchbox", { name: f.search }).fill(name);
      await expect(page.getByText(f.unowned)).toBeVisible();
      await page.getByRole("button", { name: f.searchAll }).click();
      await expect.poll(() => query(page)).toEqual({ q: name, games: "all" });
      await expect(visibleCards(page).first()).toContainText(name);
    });

    test("Back closes the panel and keeps the picks, then Forward agrees", async ({
      page,
    }) => {
      await page.goto(`/${locale}`);
      await openShelf(page, `/${locale}/shelf`);
      const total = await visibleCards(page).count();

      await filtersButton(page).click();
      await expect(panel(page)).toBeVisible();
      // From the right end, two steps of 15 minutes down.
      const longest = panel(page).getByRole("slider", { name: f.longest });
      await longest.press("ArrowLeft");
      await longest.press("ArrowLeft");
      // The left thumb, from 1 player to 3.
      const fewest = panel(page).getByRole("slider", { name: f.fewest });
      await fewest.press("ArrowRight");
      await fewest.press("ArrowRight");
      // Results change while open; the address waits (AC-10).
      await expect(
        panel(page).getByRole("button", { name: f.show }),
      ).toBeVisible();
      expect(query(page)).toEqual({});

      await page.goBack();
      await expect(panel(page)).toBeHidden();
      // The right end is the shelf's own largest count.
      await expect.poll(() => query(page).players).toMatch(/^3-\d+$/);
      const picked = query(page);
      expect(picked.time).toBe("0-270");
      const shown = await visibleCards(page).count();
      expect(shown).toBeLessThanOrEqual(total);

      await page.goForward();
      await expect.poll(() => query(page)).toEqual(picked);
      await expect(panel(page)).toBeHidden();
      await expect(visibleCards(page)).toHaveCount(shown);

      // A game sheet and a layout change keep them (AC-17).
      if (shown > 0) {
        await visibleCards(page).first().locator("a").click();
        await expect(page.getByRole("dialog")).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(page.getByRole("dialog")).toBeHidden();
        await expect.poll(() => query(page)).toEqual(picked);
        await expect(visibleCards(page)).toHaveCount(shown);
      }
      await page.locator("main [role=group] button").nth(2).click();
      await expect(visibleCards(page)).toHaveCount(shown);
      expect(query(page)).toEqual(picked);
    });

    test("every way of closing writes the address once", async ({ page }) => {
      await openShelf(page, `/${locale}/shelf`);
      const close = [
        () => panel(page).getByRole("button", { name: f.show }).click(),
        () => page.keyboard.press("Escape"),
        () => page.mouse.click(5, 5),
      ];
      const steps = await page.evaluate(() => window.history.length);

      for (const [i, act] of close.entries()) {
        await filtersButton(page).click();
        await panel(page)
          .getByRole("slider", { name: f.fewest })
          .press("ArrowRight");
        await act();
        await expect(panel(page)).toBeHidden();
        await expect
          .poll(() => query(page).players)
          .toMatch(new RegExp(`^${i + 2}-\\d+$`));
        await expect(filtersButton(page)).toBeFocused();
      }
      // The panel's entry is reused, never piled up.
      expect(await page.evaluate(() => window.history.length)).toBe(steps + 1);
    });

    test("Escape in the owner list closes only the list", async ({ page }) => {
      await openShelf(page, `/${locale}/shelf`);
      await filtersButton(page).click();
      const box = panel(page).getByRole("combobox", { name: f.owner });
      await box.click();
      const options = panel(page).getByRole("option");
      await expect(options.first()).toBeVisible();
      // The first row is "All owners"; pick the first named owner.
      await options.nth(1).click();

      await page.keyboard.press("Escape");
      await expect(panel(page).getByRole("listbox")).toHaveCount(0);
      await expect(panel(page)).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(panel(page)).toBeHidden();
      await expect.poll(() => query(page).owner).toBeTruthy();
    });

    test("typing then Back at once leaves the previous address alone", async ({
      page,
    }) => {
      await page.goto(`/${locale}`);
      await page.locator(`a[href="/${locale}/shelf"]:visible`).first().click();
      await expect(page).toHaveURL(new RegExp(`/${locale}/shelf$`));
      await page.getByRole("searchbox", { name: f.search }).fill("az");
      await page.goBack();

      await expect(page).toHaveURL(new RegExp(`/${locale}$`));
      // Longer than the typing delay, so a late write would show.
      await page.waitForTimeout(600);
      expect(new URL(page.url()).search).toBe("");
    });

    test("controls are 44px or more with no sideways scroll", async ({
      page,
    }) => {
      await openShelf(page, `/${locale}/shelf?players=2-4&time=0-90`);
      await filtersButton(page).click();
      await expect(panel(page)).toBeVisible();

      // Read once the panel has finished sliding in.
      await expect
        .poll(() =>
          panel(page)
            .locator("button, input:not([type=range])")
            .or(panel(page).locator("div:has(> input[type=range])"))
            .or(page.locator("main input[type=search]"))
            .evaluateAll((els) =>
              els
                .filter((el) => {
                  const box = el.getBoundingClientRect();
                  return box.width < 43.5 || box.height < 43.5;
                })
                .map((el) => el.outerHTML.slice(0, 160)),
            ),
        )
        .toEqual([]);
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  });
}

test("changing language keeps the search and filters", async ({ page }) => {
  await openShelf(page, "/en/shelf?q=a&players=2-4");
  await page.getByRole("button", { name: "Language: English" }).click();
  await page.getByRole("menuitemradio", { name: "中文" }).click();

  await expect(page).toHaveURL(/\/zh\/shelf\?q=a&players=2-4$/);
  await expect(
    page.getByRole("searchbox", { name: filterCopy.zh.search }),
  ).toHaveValue("a");
});
