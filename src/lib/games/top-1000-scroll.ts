// Pure, no server imports: the client list imports this (spec 0024, AC-5).

/**
 * How far to scroll so a landmark (the layout picker) stays where the reader
 * saw it after the list changes shape. `before` and `after` are its distance
 * from the top of the viewport. 0 when it did not move; a movement under half
 * a pixel is ignored so rounding never causes a nudge.
 */
export function scrollDeltaToKeepInPlace(
  before: number | null,
  after: number,
): number {
  if (before === null) return 0;
  const delta = after - before;
  return Math.abs(delta) < 0.5 ? 0 : delta;
}
