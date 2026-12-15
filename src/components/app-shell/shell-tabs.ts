import "server-only";

import { getTranslations } from "next-intl/server";
import {
  MIN_TABS_FOR_NAV,
  navCells,
  navItems,
  type NavIcon,
  type NavItem,
  type NavKey,
  type Viewer,
} from "@/lib/app-shell/nav";

/** A visible tab with its label already translated on the server. */
export type ShellTab = {
  key: NavKey;
  href: string;
  icon: NavIcon;
  label: string;
};

/** A place in the bar: one link, or a menu of links (spec 0024, AC-1). */
export type ShellCell =
  | ({ kind: "link" } & ShellTab)
  | { kind: "menu"; label: string; items: ShellTab[] };

/**
 * The viewer's cells, translated. Empty when fewer than 2 are visible, so the
 * bottom bar and the inline links render only when there is a real choice.
 */
export async function getShellTabs(
  viewer: Viewer,
  items: readonly NavItem[] = navItems,
): Promise<ShellCell[]> {
  const [t, tNav] = await Promise.all([
    getTranslations("shell.tabs"),
    getTranslations("shell.nav"),
  ]);
  const cells = navCells(viewer, items);
  if (cells.length < MIN_TABS_FOR_NAV) return [];
  const tab = (item: NavItem): ShellTab => ({
    key: item.key,
    href: item.href,
    icon: item.icon,
    label: t(item.labelKey),
  });
  return cells.map((cell) =>
    cell.kind === "link"
      ? { kind: "link", ...tab(cell.item) }
      : { kind: "menu", label: tNav("more"), items: cell.items.map(tab) },
  );
}
