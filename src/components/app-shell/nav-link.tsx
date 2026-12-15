"use client";

import {
  CircleUser,
  House,
  LibraryBig,
  LogIn,
  ShieldCheck,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { Suspense, useSyncExternalStore } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { isActiveTab, type NavIcon } from "@/lib/app-shell/nav";
import { cn } from "@/lib/utils";

// Icons travel from the server as names, since components can't be props
// across the server to client boundary.
export const navIcons: Record<NavIcon, LucideIcon> = {
  House,
  LibraryBig,
  Trophy,
  ShieldCheck,
  LogIn,
  CircleUser,
};

export type NavLinkVariant = "tab" | "inline";

type NavLinkProps = {
  href: string;
  icon: NavIcon;
  label: string;
  /** tab: bottom bar item. inline: desktop header link. */
  variant: NavLinkVariant;
  /** Overrides the real path, for the `/design` preview. */
  pathname?: string;
};

export const focusRing =
  "outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

/**
 * The path is runtime data on routes with a `[param]` (the game sheet), so the
 * live link streams in; until then the same link shows as not active.
 */
export function NavLink(props: NavLinkProps) {
  if (props.pathname !== undefined) {
    return (
      <NavLinkView
        {...props}
        active={isActiveTab(props.pathname, props.href)}
      />
    );
  }
  return (
    <Suspense fallback={<NavLinkView {...props} active={false} />}>
      <LiveNavLink {...props} />
    </Suspense>
  );
}

const noSubscription = () => () => {};

/**
 * False on the server and while React takes over its HTML, true after. The
 * server's path can differ from the browser's by then, so marking the active
 * tab any earlier causes a hydration mismatch.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
}

function LiveNavLink(props: NavLinkProps) {
  const currentPath = usePathname();
  const hydrated = useHydrated();
  return (
    <NavLinkView
      {...props}
      active={hydrated && isActiveTab(currentPath, props.href)}
    />
  );
}

function NavLinkView({
  href,
  icon,
  label,
  variant,
  active,
}: NavLinkProps & { active: boolean }) {
  const Icon = navIcons[icon];

  if (variant === "inline") {
    return (
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground motion-safe:transition-colors motion-safe:duration-150 motion-safe:ease-out",
          focusRing,
          active &&
            "text-primary after:absolute after:inset-x-3 after:bottom-1 after:h-0.5 after:rounded-full after:bg-primary hover:text-primary",
        )}
      >
        <Icon aria-hidden className="size-5" />
        {label}
      </Link>
    );
  }

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex min-h-11 min-w-11 flex-1 flex-col items-center justify-center gap-1 rounded-lg text-xs font-medium text-muted-foreground motion-safe:transition-colors motion-safe:duration-150 motion-safe:ease-out",
        focusRing,
        active &&
          "text-primary before:absolute before:inset-x-1/4 before:top-0 before:h-0.5 before:rounded-full before:bg-primary",
      )}
    >
      <Icon aria-hidden className="size-5" />
      <span>{label}</span>
    </Link>
  );
}
