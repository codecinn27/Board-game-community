import { Skeleton } from "@/components/ui/skeleton";

type ShelfSkeletonProps = {
  /** "Loading games", from the server translations. */
  label: string;
};

/**
 * The loading shape: the search row, a count bar, the layout picker row, and
 * six cards with the Grid card's footprint, whatever layout is saved (spec
 * 0007, AC-22; spec 0021).
 */
export function ShelfSkeleton({ label }: ShelfSkeletonProps) {
  return (
    <>
      <div className="flex w-full flex-col gap-3.5">
        {/* The search box and Filters button, then the count line. */}
        <div aria-hidden className="flex gap-2">
          <Skeleton className="h-12 flex-1 rounded-xl" />
          <Skeleton className="h-12 w-28 rounded-xl" />
        </div>
        <Skeleton aria-hidden className="h-5 w-20" />
        {/* The layout picker row: the sort note and four buttons (AC-22). */}
        <div aria-hidden className="flex items-center justify-between gap-3">
          <Skeleton className="h-4 w-12" />
          <Skeleton className="h-13 w-47.5 rounded-xl" />
        </div>
        <ul
          aria-busy="true"
          aria-label={label}
          className="grid w-full grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-6 md:gap-x-4 xl:grid-cols-10"
        >
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className="flex flex-col gap-1.5">
              <Skeleton className="aspect-square w-full rounded-xl" />
              <Skeleton className="h-6 w-3/4" />
              <div className="flex flex-col gap-0.5">
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-5 w-1/2" />
                <Skeleton className="h-5 w-2/5" />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
