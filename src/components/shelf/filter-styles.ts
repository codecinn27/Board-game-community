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

/** The filters panel: a bottom sheet on phones and a side panel from `md`. */
export const filterSheet =
  "fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] flex-col rounded-t-[28px] bg-card text-card-foreground outline-none data-ending-style:translate-y-full data-starting-style:translate-y-full motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out md:inset-y-0 md:left-auto md:max-h-none md:w-105 md:rounded-t-none md:rounded-l-[28px] md:data-ending-style:translate-x-full md:data-ending-style:translate-y-0 md:data-starting-style:translate-x-full md:data-starting-style:translate-y-0";
