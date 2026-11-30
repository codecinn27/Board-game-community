import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, setLocale } from "@/components/home/test-intl";
import { AddGameButton } from "./add-game-button";

const auth = vi.hoisted(() => ({ getViewer: vi.fn() }));

vi.mock(
  "next-intl/server",
  async () => (await import("@/components/home/test-intl")).intlServerMock,
);
vi.mock(
  "@/i18n/navigation",
  async () => (await import("@/components/home/test-intl")).navigationMock,
);
vi.mock("@/lib/auth/viewer", () => ({ getViewer: auth.getViewer }));

// Spec 0017, AC-2, AC-3, AC-4, AC-7.

describe("AddGameButton", () => {
  beforeEach(() => {
    setLocale("en");
    auth.getViewer.mockReset();
  });

  it("renders nothing for a guest", async () => {
    auth.getViewer.mockResolvedValue({ kind: "guest" });

    expect(await AddGameButton()).toBeNull();
  });

  it.each([
    ["member", "active"],
    ["member", "disabled"],
    ["admin", "active"],
    ["super_admin", "active"],
  ])("links a %s (%s) to the Add page", async (role, status) => {
    auth.getViewer.mockResolvedValue({ kind: "member", role, status });

    const html = render(await AddGameButton());

    expect(html).toContain('href="/en/games/new"');
    expect(html).toContain('aria-label="Add game"');
  });

  it("names the button in Chinese", async () => {
    setLocale("zh");
    auth.getViewer.mockResolvedValue({
      kind: "member",
      role: "member",
      status: "active",
    });

    const html = render(await AddGameButton());

    expect(html).toContain('href="/zh/games/new"');
    expect(html).toContain('aria-label="添加游戏"');
  });
});
