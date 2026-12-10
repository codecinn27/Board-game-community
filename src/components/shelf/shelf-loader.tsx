import { cookies } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { getShelfData, type ShelfData } from "@/lib/games/shelf";
import {
  knownValues,
  parsePicks,
  toSearchParams,
} from "@/lib/games/shelf-filter";
import {
  parseShelfLayout,
  SHELF_LAYOUT_COOKIE,
} from "@/lib/games/shelf-layout";
import { ShelfContent } from "./shelf-content";
import { ShelfError } from "./shelf-error";

type ShelfLoaderProps = {
  /** Passed down unread: only this component, inside `Suspense`, awaits it. */
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export async function ShelfLoader({ searchParams }: ShelfLoaderProps) {
  const params = await searchParams;
  let data: ShelfData | null = null;
  try {
    data = await getShelfData(await getLocale());
  } catch {
    // Leave `data` null: the error block below handles it.
  }

  if (data === null) {
    const t = await getTranslations("shelf.error");
    return (
      <ShelfError title={t("title")} body={t("body")} retryLabel={t("retry")} />
    );
  }
  // Read here, inside Suspense, never in the page (Cache Components rule).
  const layout = parseShelfLayout(
    (await cookies()).get(SHELF_LAYOUT_COOKIE)?.value,
  );
  const picks = parsePicks(
    toSearchParams(params),
    knownValues(data.owners, data.choices),
  );
  return <ShelfContent data={data} picks={picks} layout={layout} />;
}
