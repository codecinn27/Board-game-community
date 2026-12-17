import { afterEach, describe, expect, it } from "vitest";
import { render, setLocale, textOf } from "@/components/home/test-intl";
import { TopPagePicker, TopPageSteps } from "./top-page-picker";

// Spec 0025: the page chips (Option 1, "Rank grid").

const hrefFor = (page: number) =>
  `/en/top-1000${page === 1 ? "" : `?page=${page}`}`;

afterEach(() => setLocale("en"));

describe("TopPagePicker", () => {
  it("shows ten chips, each a link with its page and rank range", () => {
    const html = render(
      <TopPagePicker page={1} hrefFor={hrefFor} onPick={() => {}} />,
    );
    expect(html.match(/<a /g)).toHaveLength(10);
    expect(html).toContain('href="/en/top-1000"');
    expect(html).toContain('href="/en/top-1000?page=10"');
    expect(textOf(html)).toContain("3 201–300");
    expect(textOf(html)).toContain("10 901–1000");
  });

  it("marks only the current page for screen readers", () => {
    const html = render(
      <TopPagePicker page={3} hrefFor={hrefFor} onPick={() => {}} />,
    );
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(
      /aria-current="page"[^>]*aria-label="Page 3, ranks 201–300"/,
    );
  });

  it("labels the chips in Chinese on /zh", () => {
    setLocale("zh");
    const html = render(
      <TopPagePicker page={2} hrefFor={hrefFor} onPick={() => {}} />,
    );
    expect(html).toContain('aria-label="第 2 页，第 101–200 名"');
    expect(html).toContain("按排名跳转");
  });
});

describe("TopPageSteps", () => {
  const steps = (page: number) =>
    render(<TopPageSteps page={page} hrefFor={hrefFor} onPick={() => {}} />);

  it("offers only Next on page 1", () => {
    const html = steps(1);
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toContain('rel="next"');
    expect(html).toContain('href="/en/top-1000?page=2"');
    expect(textOf(html)).toBe("Next Ranks 101–200");
  });

  it("offers Previous and Next on the pages between", () => {
    const html = steps(5);
    expect(html.match(/<a /g)).toHaveLength(2);
    expect(html).toContain('href="/en/top-1000?page=4"');
    expect(html).toContain('href="/en/top-1000?page=6"');
    expect(textOf(html)).toBe("Previous Ranks 301–400 Next Ranks 501–600");
  });

  it("links Previous from page 2 back to the plain page 1 address", () => {
    expect(steps(2)).toContain('href="/en/top-1000"');
  });

  it("offers only Previous on page 10", () => {
    const html = steps(10);
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toContain('rel="prev"');
    expect(textOf(html)).toBe("Previous Ranks 801–900");
  });

  it("speaks Chinese on /zh", () => {
    setLocale("zh");
    expect(textOf(steps(3))).toBe("上一页 第 101–200 名 下一页 第 301–400 名");
  });
});
