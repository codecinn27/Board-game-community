import { describe, expect, it } from "vitest";
import {
  isActiveTab,
  menuCurrent,
  navCells,
  navItems,
  navViewer,
  visibleTabs,
} from "./nav";

const allOn = navItems.map((item) => ({ ...item, enabled: true }));

describe("visibleTabs", () => {
  it("gives a guest home, shelf, top 1000, and sign in today", () => {
    expect(visibleTabs("guest").map((i) => i.key)).toEqual([
      "home",
      "shelf",
      "top1000",
      "signIn",
    ]);
  });

  // Spec 0017, AC-1.
  it("gives a member home, shelf, top 1000, and me, with no add", () => {
    expect(visibleTabs("member").map((i) => i.key)).toEqual([
      "home",
      "shelf",
      "top1000",
      "me",
    ]);
  });

  it("gives an admin the member tabs plus review, between top 1000 and me", () => {
    expect(visibleTabs("admin").map((i) => i.key)).toEqual([
      "home",
      "shelf",
      "top1000",
      "review",
      "me",
    ]);
  });

  it("never shows review to a guest or a member", () => {
    expect(visibleTabs("guest").map((i) => i.key)).not.toContain("review");
    expect(visibleTabs("member").map((i) => i.key)).not.toContain("review");
  });

  it("orders the guest set home, shelf, top 1000, sign in", () => {
    expect(visibleTabs("guest", allOn).map((i) => i.key)).toEqual([
      "home",
      "shelf",
      "top1000",
      "signIn",
    ]);
  });

  it("orders the member set home, shelf, top 1000, me", () => {
    expect(visibleTabs("member", allOn).map((i) => i.key)).toEqual([
      "home",
      "shelf",
      "top1000",
      "me",
    ]);
  });

  it("never shows a member item to a guest", () => {
    const guestKeys = visibleTabs("guest", allOn).map((i) => i.key);
    expect(guestKeys).not.toContain("me");
  });

  it("never shows sign in to an admin", () => {
    expect(visibleTabs("admin", allOn).map((i) => i.key)).not.toContain(
      "signIn",
    );
  });

  it("never shows sign in to a member", () => {
    expect(visibleTabs("member", allOn).map((i) => i.key)).not.toContain(
      "signIn",
    );
  });

  it("skips disabled items", () => {
    expect(visibleTabs("member", [])).toEqual([]);
  });

  it("has unique keys", () => {
    const keys = navItems.map((i) => i.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

// Spec 0024, AC-1.
describe("navCells", () => {
  const shape = (viewer: Parameters<typeof navCells>[0]) =>
    navCells(viewer).map((cell) =>
      cell.kind === "link" ? cell.item.key : cell.items.map((i) => i.key),
    );

  it("gives a guest plain links", () => {
    expect(shape("guest")).toEqual(["home", "shelf", "top1000", "signIn"]);
  });

  it("gives a member plain links", () => {
    expect(shape("member")).toEqual(["home", "shelf", "top1000", "me"]);
  });

  it("gives an admin one menu cell holding top 1000 and review", () => {
    expect(shape("admin")).toEqual([
      "home",
      "shelf",
      ["top1000", "review"],
      "me",
    ]);
  });

  it("keeps a lone top 1000 as a link when review is off", () => {
    const noReview = navItems.map((i) => ({
      ...i,
      enabled: i.key !== "review",
    }));
    expect(navCells("admin", noReview).map((c) => c.kind)).toEqual([
      "link",
      "link",
      "link",
      "link",
    ]);
  });
});

describe("menuCurrent", () => {
  const items = navItems.filter(
    (i) => i.key === "top1000" || i.key === "review",
  );

  // Spec 0024, AC-2.
  it("follows the page you are on", () => {
    expect(menuCurrent(items, "/top-1000")).toMatchObject({
      item: { key: "top1000" },
      active: true,
    });
    expect(menuCurrent(items, "/admin/review")).toMatchObject({
      item: { key: "review" },
      active: true,
    });
  });

  it("shows top 1000, not highlighted, anywhere else", () => {
    expect(menuCurrent(items, "/shelf")).toMatchObject({
      item: { key: "top1000" },
      active: false,
    });
  });
});

describe("navViewer", () => {
  it("maps a guest to guest", () => {
    expect(navViewer({ kind: "guest" })).toBe("guest");
  });

  it("maps an active admin to admin", () => {
    expect(navViewer({ kind: "member", role: "admin", status: "active" })).toBe(
      "admin",
    );
  });

  it("gives an active super admin the admin tabs (spec 0016, AC-2)", () => {
    expect(
      navViewer({ kind: "member", role: "super_admin", status: "active" }),
    ).toBe("admin");
    expect(
      navViewer({ kind: "member", role: "super_admin", status: "disabled" }),
    ).toBe("member");
  });

  it("treats a disabled admin and a plain member as member", () => {
    expect(
      navViewer({ kind: "member", role: "admin", status: "disabled" }),
    ).toBe("member");
    expect(
      navViewer({ kind: "member", role: "member", status: "active" }),
    ).toBe("member");
  });
});

describe("isActiveTab", () => {
  it.each([
    ["/", "/", true],
    ["/shelf", "/", false],
    ["/shelf", "/shelf", true],
    ["/shelf/abc", "/shelf", true],
    ["/shelfish", "/shelf", false],
    ["/", "/shelf", false],
  ])("isActiveTab(%s, %s) is %s", (pathname, href, expected) => {
    expect(isActiveTab(pathname, href)).toBe(expected);
  });
});
