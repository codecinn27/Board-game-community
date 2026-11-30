import { Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getViewer } from "@/lib/auth/viewer";
import { cn } from "@/lib/utils";

const focusRing =
  "outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

/**
 * The floating plus on the shelf, for signed in members only (spec 0017). It
 * reads the session, so the page renders it under `Suspense`. Showing it grants
 * nothing: the proxy, the Add page, and the database decide who may add.
 */
export async function AddGameButton() {
  const viewer = await getViewer();
  if (viewer.kind !== "member") return null;
  const t = await getTranslations("shelf");

  return (
    <>
      <Link
        href="/games/new"
        aria-label={t("add")}
        className={cn(
          // Under the bottom bar and header (z-40) and the game sheet (z-50).
          // On phones: the 64px bar plus 16px, above the home indicator.
          "fixed right-(--page-gutter) bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md motion-safe:transition-transform motion-safe:duration-150 motion-safe:ease-out motion-safe:active:scale-95 md:bottom-8",
          focusRing,
        )}
      >
        <Plus aria-hidden className="size-6" />
      </Link>
      {/* Room under the games, so the last row scrolls clear of the button. */}
      <div aria-hidden className="order-last h-16 w-full" />
    </>
  );
}
