/**
 * `min–max` for two known ends, one number when they are equal, and `?` when
 * either end is unknown. Returns plain numbers so the caller formats them.
 */
export type Range =
  | { kind: "unknown" }
  | { kind: "single"; value: number }
  | { kind: "range"; min: number; max: number };

export function formatRange(min: number | null, max: number | null): Range {
  if (min === null || max === null) return { kind: "unknown" };
  if (min === max) return { kind: "single", value: min };
  return { kind: "range", min, max };
}
