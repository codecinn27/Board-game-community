import { isAdminRole, type Role } from "@/lib/auth/roles";

// The one source of tabs for the bottom bar and the desktop header.
// Each feature that ships a page flips its `enabled` flag here.

export type Viewer = "guest" | "member" | "admin";

export type NavKey = "home" | "shelf" | "top1000" | "review" | "signIn" | "me";

export type NavIcon =
  "House" | "LibraryBig" | "Trophy" | "ShieldCheck" | "LogIn" | "CircleUser";

export type NavItem = {
  key: NavKey;
  href: string;
  icon: NavIcon;
  /** Key under `shell.tabs` in the message files. */
  labelKey: NavKey;
  audience: "all" | Viewer;
  enabled: boolean;
};

// Order matters: guest is home, shelf, top 1000, signIn; member is home, shelf,
// top 1000, me; an admin also gets review, between top 1000 and me (the bar shows
// those two as one menu cell, see `navCells`). Tabs are places to go, not
// actions: Add is a button on the shelf page (spec 0017).
export const navItems: readonly NavItem[] = [
  {
    // Feature 15 (Home page).
    key: "home",
    href: "/",
    icon: "House",
    labelKey: "home",
    audience: "all",
    enabled: true,
  },
  {
    // The tracer list today; the real shelf is feature 8.
    key: "shelf",
    href: "/shelf",
    icon: "LibraryBig",
    labelKey: "shelf",
    audience: "all",
    enabled: true,
  },
  {
    // Feature 28 (BGG Top 1000, spec 0024).
    key: "top1000",
    href: "/top-1000",
    icon: "Trophy",
    labelKey: "top1000",
    audience: "all",
    enabled: true,
  },
  {
    // Feature 7 (Add a game I own): the admin only review list.
    key: "review",
    href: "/admin/review",
    icon: "ShieldCheck",
    labelKey: "review",
    audience: "admin",
    enabled: true,
  },
  {
    // Feature 6 (Member accounts).
    key: "signIn",
    href: "/sign-in",
    icon: "LogIn",
    labelKey: "signIn",
    audience: "guest",
    enabled: true,
  },
  {
    // Feature 6 (Member accounts).
    key: "me",
    href: "/me",
    icon: "CircleUser",
    labelKey: "me",
    audience: "member",
    enabled: true,
  },
];

/** Enabled items for this viewer, in config order. */
export function visibleTabs(
  viewer: Viewer,
  items: readonly NavItem[] = navItems,
): NavItem[] {
  return items.filter(
    (item) =>
      item.enabled &&
      (item.audience === "all" ||
        item.audience === viewer ||
        // An admin is a member with extra tabs.
        (item.audience === "member" && viewer === "admin")),
  );
}

/** One place in the bar: a plain link, or a small menu of links. */
export type NavCell =
  { kind: "link"; item: NavItem } | { kind: "menu"; items: NavItem[] };

/** The two pages an admin reaches through one menu cell (spec 0024, AC-1). */
const MENU_KEYS: readonly NavKey[] = ["top1000", "review"];

/**
 * What the bar and the header draw. Everyone gets plain link cells, except an
 * active admin: Top 1000 and Review become one menu cell, in Top 1000's place, so
 * the phone bar keeps 4 cells.
 */
export function navCells(
  viewer: Viewer,
  items: readonly NavItem[] = navItems,
): NavCell[] {
  const tabs = visibleTabs(viewer, items);
  const grouped = tabs.filter((item) => MENU_KEYS.includes(item.key));
  const asMenu = viewer === "admin" && grouped.length === MENU_KEYS.length;
  const cells: NavCell[] = [];
  for (const item of tabs) {
    if (!asMenu || !MENU_KEYS.includes(item.key)) {
      cells.push({ kind: "link", item });
    } else if (item.key === MENU_KEYS[0]) {
      cells.push({ kind: "menu", items: grouped });
    }
  }
  return cells;
}

/** The menu item that matches this page; Top 1000 when none does (AC-2). */
export function menuCurrent(
  items: readonly NavItem[],
  pathname: string,
): { item: NavItem | undefined; active: boolean } {
  const match = items.find((item) => isActiveTab(pathname, item.href));
  return { item: match ?? items[0], active: match !== undefined };
}

/** The tab set for a signed in or signed out viewer. Disabled admins are members. */
export function navViewer(
  viewer:
    | { kind: "guest" }
    | {
        kind: "member";
        role: Role;
        status: "active" | "disabled";
      },
): Viewer {
  if (viewer.kind === "guest") return "guest";
  return isAdminRole(viewer.role) && viewer.status === "active"
    ? "admin"
    : "member";
}

/** The bar and the inline links only render with 2 or more tabs. */
export const MIN_TABS_FOR_NAV = 2;

/**
 * `/` matches only `/`. Any other href matches itself or anything under it,
 * so `/shelf` matches `/shelf/x` but not `/shelfish`.
 */
export function isActiveTab(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
