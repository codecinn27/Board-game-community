import { beforeEach, describe, expect, it } from "vitest";
import { render, setLocale, textOf } from "@/components/home/test-intl";
import { CoverPicker } from "./cover-picker";

// Spec 0013, AC-46 and AC-47: the cover field's two buttons and two inputs.
// Picking a real file needs a browser, so e2e/add-game.spec.ts covers that.

function inputs(html: string) {
  return [...html.matchAll(/<input[^>]*type="file"[^>]*>/g)].map((m) => m[0]);
}

describe("CoverPicker", () => {
  beforeEach(() => setLocale("en"));

  // covers: AC-46
  it("has a gallery input and a back camera input, both for images", () => {
    const [gallery, camera, ...rest] = inputs(
      render(<CoverPicker value={null} onChange={() => {}} />),
    );

    expect(rest).toHaveLength(0);
    expect(gallery).toContain('accept="image/*"');
    expect(gallery).not.toContain("capture");
    expect(camera).toContain('accept="image/*"');
    expect(camera).toContain('capture="environment"');
  });

  // covers: AC-46
  it("keeps the label pointing at the gallery input", () => {
    const html = render(<CoverPicker value={null} onChange={() => {}} />);
    const forId = /<label[^>]*for="([^"]+)"/.exec(html)?.[1];
    const [gallery] = inputs(html);

    expect(forId).toBeDefined();
    expect(gallery).toContain(`id="${forId}"`);
  });

  // covers: AC-46
  it("shows Take photo first, on touch devices only, then Choose file", () => {
    const html = render(<CoverPicker value={null} onChange={() => {}} />);
    const text = textOf(html);

    expect(text.indexOf("Take photo")).toBeGreaterThan(-1);
    expect(text.indexOf("Take photo")).toBeLessThan(
      text.indexOf("Choose file"),
    );
    const takePhoto =
      /<button[^>]*class="([^"]*)"[^>]*>(?:(?!<\/button>)[\s\S])*Take photo/.exec(
        html,
      );
    expect(takePhoto?.[1]).toContain("hidden");
    expect(takePhoto?.[1]).toContain("pointer-coarse:inline-flex");
  });

  // covers: AC-46
  it("turns both buttons and both inputs off while the form is busy", () => {
    const html = render(
      <CoverPicker value={null} onChange={() => {}} disabled />,
    );

    expect(inputs(html).every((input) => input.includes("disabled"))).toBe(
      true,
    );
    expect(html.match(/<button[^>]*disabled/g)?.length).toBeGreaterThanOrEqual(
      2,
    );
  });

  // covers: AC-47
  it("has both labels in Chinese", () => {
    setLocale("zh");
    const text = textOf(
      render(<CoverPicker value={null} onChange={() => {}} />),
    );

    expect(text).toContain("拍照");
    expect(text).toContain("选择文件");
  });
});
