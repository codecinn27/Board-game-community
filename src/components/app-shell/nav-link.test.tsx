import { type ComponentProps } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { NavLink } from "./nav-link";

vi.mock("@/i18n/navigation", () => ({
  Link: (props: ComponentProps<"a">) => <a {...props} />,
  usePathname: () => "/shelf",
}));

describe("NavLink server HTML", () => {
  it("marks no tab active, so the browser's first render always matches", () => {
    const html = renderToString(
      <NavLink href="/shelf" icon="House" label="Shelf" variant="tab" />,
    );
    expect(html).toContain('href="/shelf"');
    expect(html).not.toContain("aria-current");
  });

  it("still marks it for a path given by hand (the design preview)", () => {
    const html = renderToString(
      <NavLink
        href="/shelf"
        icon="House"
        label="Shelf"
        variant="tab"
        pathname="/shelf"
      />,
    );
    expect(html).toContain('aria-current="page"');
  });
});
