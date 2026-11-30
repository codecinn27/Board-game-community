import { isValidElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Link } from "@/i18n/navigation";
import { GoogleButton } from "./google-button";
import { RegisterForm } from "./register-form";
import { SignInContent } from "./sign-in-content";

// Spec 0015, AC-1 and AC-12: when the Google button is on the page.

vi.mock("server-only", () => ({}));
vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) => key,
  getMessages: async () => ({ auth: {} }),
}));
const hasInvitePass = vi.fn();
vi.mock("@/lib/auth/invite-cookie", () => ({
  hasInvitePass: () => hasInvitePass(),
}));
vi.mock("./google-button", () => ({ GoogleButton: () => null }));
vi.mock("./auth-scene", () => ({
  AuthCard: () => null,
  AuthFooter: () => null,
}));
vi.mock("./sign-in-form", () => ({ SignInForm: () => null }));
vi.mock("./register-form", () => ({ RegisterForm: () => null }));
vi.mock("./invite-form", () => ({ InviteForm: () => null }));
vi.mock("./form-parts", () => ({ Notice: () => null }));
vi.mock("@/i18n/navigation", () => ({ Link: () => null }));
vi.mock("@/i18n/intl-client-provider", () => ({
  IntlClientProvider: () => null,
}));

type Props = { children?: ReactNode; href?: unknown };

function find(node: ReactNode, type: unknown): Props | undefined {
  if (Array.isArray(node)) {
    return node.map((child) => find(child, type)).find(Boolean);
  }
  if (!isValidElement<Props>(node)) return undefined;
  return node.type === type ? node.props : find(node.props.children, type);
}

function render(params: Record<string, string>) {
  return SignInContent({ searchParams: Promise.resolve(params) });
}

async function shows(
  params: Record<string, string>,
  type: unknown = GoogleButton,
) {
  return find(await render(params), type) !== undefined;
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "site-key");
  vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "client-id");
  hasInvitePass.mockResolvedValue(false);
});

describe("Google button placement", () => {
  it("shows when signing in, and after a valid invite pass", async () => {
    expect(await shows({})).toBe(true);
    hasInvitePass.mockResolvedValue(true);
    expect(await shows({ mode: "register" })).toBe(true);
  });

  it("is absent on the invite code step", async () => {
    expect(await shows({ mode: "register" })).toBe(false);
  });

  it("is absent with no client ID", async () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "");
    expect(await shows({})).toBe(false);
  });
});

describe("Google path after the invite code (AC-15)", () => {
  const params = { mode: "register", via: "google", next: "/shelf" };

  beforeEach(() => hasInvitePass.mockResolvedValue(true));

  it("shows the button and a way to email, but no form", async () => {
    const page = await render(params);
    expect(find(page, GoogleButton)).toBeDefined();
    expect(find(page, RegisterForm)).toBeUndefined();
    expect(find(page, Link)?.href).toEqual({
      pathname: "/sign-in",
      query: { mode: "register", next: "/shelf" },
    });
  });

  it("shows the email form without via, or with another value", async () => {
    expect(await shows({ mode: "register" }, RegisterForm)).toBe(true);
    expect(await shows({ ...params, via: "x" }, RegisterForm)).toBe(true);
  });

  it("shows the email form with no client ID", async () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "");
    expect(await shows(params, RegisterForm)).toBe(true);
  });

  it("never replaces the pass: without one there is no button", async () => {
    hasInvitePass.mockResolvedValue(false);
    expect(await shows(params)).toBe(false);
    expect(await shows(params, RegisterForm)).toBe(false);
  });
});
