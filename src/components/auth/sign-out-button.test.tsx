import type * as ReactDom from "react-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, setLocale, textOf } from "@/components/home/test-intl";
import { SignOutButton } from "./sign-out-button";

// Spec 0015, AC-16: the shelf view shows only while the sign out runs.

const useFormStatus = vi.fn();
vi.mock("react-dom", async (original) => ({
  ...(await original<typeof ReactDom>()),
  useFormStatus: () => useFormStatus(),
}));

beforeEach(() => {
  setLocale("en");
  useFormStatus.mockReturnValue({ pending: false });
});

describe("SignOutButton", () => {
  it("is a plain button until the form is sent", () => {
    const html = render(<SignOutButton />);
    expect(textOf(html)).toBe("Sign out");
    expect(html).not.toContain('disabled=""');
    expect(html).not.toContain("bg-cover-1");
  });

  it("disables the button and shows the shelf while pending", () => {
    useFormStatus.mockReturnValue({ pending: true });
    const html = render(<SignOutButton />);
    expect(html).toContain('disabled=""');
    expect(html).toContain('role="status"');
    expect(textOf(html)).toContain("Signing you out");
    expect(textOf(html)).toContain("Putting the games back on the shelf.");
    expect(html.match(/motion-safe:animate-pulse/g)).toHaveLength(8);
  });

  it("speaks Chinese", () => {
    setLocale("zh");
    useFormStatus.mockReturnValue({ pending: true });
    expect(textOf(render(<SignOutButton />))).toContain("正在退出登录");
  });
});
