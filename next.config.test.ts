import { describe, expect, it } from "vitest";
import { COVER_CACHE_SECONDS, COVER_WIDTHS } from "@/lib/games/cover-image";
import nextConfig from "./next.config";

// Guards for the cover image settings (option A of the cover cost plan).
describe("next.config images", () => {
  const images = nextConfig.images ?? {};

  it("keeps resized covers for the cover cache life, never longer", () => {
    // Longer than the recycle bin's 30 days could show an old picture under
    // a reused file name.
    expect(images.minimumCacheTTL).toBe(COVER_CACHE_SECONDS);
    expect(COVER_CACHE_SECONDS).toBe(30 * 24 * 60 * 60);
  });

  it("offers a width at least as wide as the widest stored cover", () => {
    const widths = [
      ...(images.deviceSizes ?? []),
      ...(images.imageSizes ?? []),
    ];
    expect(Math.max(...widths)).toBeGreaterThanOrEqual(
      Math.max(...COVER_WIDTHS),
    );
  });

  it("offers few widths, so each cover has few resized copies", () => {
    const widths = [
      ...(images.deviceSizes ?? []),
      ...(images.imageSizes ?? []),
    ];
    expect(widths.length).toBeLessThanOrEqual(6);
  });
});
