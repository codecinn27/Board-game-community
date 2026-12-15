"use client";

import { ChevronDown } from "lucide-react";
import { Suspense } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Link, usePathname } from "@/i18n/navigation";
import { isActiveTab, type NavIcon, type NavKey } from "@/lib/app-shell/nav";
import { cn } from "@/lib/utils";
import {
  focusRing,
  navIcons,
  useHydrated,
  type NavLinkVariant,
} from "./nav-link";

type MenuTab = { key: NavKey; href: string; icon: NavIcon; label: string };

type NavMenuProps = {
  /** Names the menu for screen readers, in the page's language. */
  label: string;
  /** Top 1000 first: it is what the cell shows on any other page. */
  items: MenuTab[];
  variant: NavLinkVariant;
  /** Overrides the real path, for the `/design` preview. */
  pathname?: string;
};

/**
 * The admin's shared cell (spec 0024, AC-1 and AC-2). It shows the icon and
 * label of the page you are on (Top 1000 or Review), Top 1000 anywhere else, and
 * opens a small menu with both. Like `NavLink`, it reads the path inside its own
 * `Suspense`, so dynamic routes such as `/games/[id]` can render.
 */
export function NavMenu(props: NavMenuProps) {
  if (props.pathname !== undefined) {
    return <NavMenuView {...props} path={props.pathname} />;
  }
  return (
    <Suspense fallback={<NavMenuView {...props} path={null} />}>
      <LiveNavMenu {...props} />
    </Suspense>
  );
}

function LiveNavMenu(props: NavMenuProps) {
  const currentPath = usePathname();
  const hydrated = useHydrated();
  return <NavMenuView {...props} path={hydrated ? currentPath : null} />;
}

function NavMenuView({
  label,
  items,
  variant,
  path,
}: NavMenuProps & { path: string | null }) {
  const match =
    path === null
      ? undefined
      : items.find((item) => isActiveTab(path, item.href));
  const shown = match ?? items[0];
  if (shown === undefined) return null;
  const active = match !== undefined;
  const Icon = navIcons[shown.icon];
  const isTab = variant === "tab";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground data-popup-open:bg-accent data-popup-open:text-accent-foreground motion-safe:transition-colors motion-safe:duration-150 motion-safe:ease-out",
          focusRing,
          isTab
            ? "flex-1 flex-col gap-1 text-xs hover:bg-transparent"
            : "gap-2 px-3 text-sm",
          active &&
            (isTab
              ? "text-primary before:absolute before:inset-x-1/4 before:top-0 before:h-0.5 before:rounded-full before:bg-primary"
              : "text-primary after:absolute after:inset-x-3 after:bottom-1 after:h-0.5 after:rounded-full after:bg-primary hover:text-primary"),
        )}
      >
        <Icon aria-hidden className="size-5" />
        <span className="flex items-center gap-0.5">
          {shown.label}
          <ChevronDown aria-hidden className="size-3.5" />
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        aria-label={label}
        side={isTab ? "top" : "bottom"}
        align={isTab ? "center" : "start"}
        className="w-auto min-w-44"
      >
        {items.map((item) => {
          const ItemIcon = navIcons[item.icon];
          const current = path !== null && isActiveTab(path, item.href);
          return (
            <DropdownMenuItem
              key={item.key}
              className="min-h-11 gap-3 px-3 py-2 text-base"
              render={
                <Link
                  href={item.href}
                  prefetch={false}
                  aria-current={current ? "page" : undefined}
                />
              }
            >
              <ItemIcon aria-hidden className="size-5" />
              {item.label}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
