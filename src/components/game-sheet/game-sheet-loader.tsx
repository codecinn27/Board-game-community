import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { type ReactNode, Suspense } from "react";
import { type Locale } from "@/i18n/routing";
import { getGameDetail, type GameDetail } from "@/lib/games/detail";
import { getMemberLocations } from "@/lib/location/members";
import { CloseLink } from "./close-link";
import { GameSheet } from "./game-sheet";
import { SheetError } from "./sheet-error";

type GameSheetLoaderProps = {
  /** The route param, as given. */
  id: string;
};

/**
 * The same sheet again, with each owner's location for a signed in viewer
 * (spec 0019, AC-9). It reads the session, so it streams in per request under
 * `Suspense`; a visitor gets the sheet exactly as the cached fallback drew it.
 */
async function SheetWithLocations({
  game,
  locale,
  closeControl,
}: {
  game: GameDetail;
  locale: Locale;
  closeControl: ReactNode;
}) {
  const locations = await getMemberLocations(
    game.owners.map((owner) => owner.memberId),
    locale,
  );
  return (
    <GameSheet
      game={game}
      variant="page"
      closeControl={closeControl}
      locations={locations}
    />
  );
}

/**
 * Reads one game and renders its sheet, for the page and the overlay alike
 * (spec 0008). An unknown id is the 404; a failed read is the error block.
 */
export async function GameSheetLoader({ id }: GameSheetLoaderProps) {
  const [t, locale] = await Promise.all([getTranslations("game"), getLocale()]);
  let game: GameDetail | null = null;
  let failed = false;
  try {
    game = await getGameDetail(id, locale);
  } catch {
    failed = true;
  }

  if (failed) {
    const error = (
      <SheetError
        title={t("error.title")}
        body={t("error.body")}
        retryLabel={t("error.retry")}
      />
    );
    return error;
  }
  if (game === null) notFound();

  // The cached sheet is the fallback: it carries no location, and it stays
  // static for everyone. Owner rows keep a fixed height, so nothing jumps.
  const closeControl = <CloseLink label={t("close")} />;
  return (
    <Suspense
      fallback={
        <GameSheet game={game} variant="page" closeControl={closeControl} />
      }
    >
      <SheetWithLocations
        game={game}
        locale={locale}
        closeControl={closeControl}
      />
    </Suspense>
  );
}
