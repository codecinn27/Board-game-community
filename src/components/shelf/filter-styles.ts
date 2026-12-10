// Classes shared by the shelf search and filter controls (spec 0021).

export const focusRing =
  "outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const chip =
  "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-sm";

/** A picked value in the panel. */
export const chosenChip = `${chip} border-primary bg-primary text-primary-foreground`;

/** A removable pick under the search box. */
export const pickChip = `${chip} border-border bg-secondary text-secondary-foreground`;

/** A choice that can be switched on and off, styled from `aria-pressed`. */
export const toggleChip = `${chip} min-w-11 justify-center border-input bg-card aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground`;
