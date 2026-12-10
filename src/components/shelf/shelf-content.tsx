import {
  type AbstractIntlMessages,
  useLocale,
  useMessages,
  useTranslations,
} from "next-intl";
import { IntlClientProvider } from "@/i18n/intl-client-provider";
import { type ShelfData } from "@/lib/games/shelf";
import { EMPTY_PICKS, type Picks } from "@/lib/games/shelf-filter";
import { type ShelfLayout } from "@/lib/games/shelf-layout";
import { ShelfCard } from "./shelf-card";
import { ShelfEmpty } from "./shelf-empty";
import { ShelfFilters } from "./shelf-filters";
import { useShelfLayoutLabels } from "./shelf-grid";

type ShelfContentProps = {
  data: ShelfData;
  /** What the address asks for; missing means no search and no filters. */
  picks?: Picks;
  /** Missing means Grid. */
  layout?: ShelfLayout;
};

/** Everything under the `h1`: search, filters, the count, and the games. */
export function ShelfContent({
  data,
  picks = EMPTY_PICKS,
  layout = "grid",
}: ShelfContentProps) {
  const t = useTranslations("shelf");
  const locale = useLocale();
  const layoutLabels = useShelfLayoutLabels();
  const shelf = useMessages().shelf as AbstractIntlMessages;

  if (data.games.length === 0) {
    return <ShelfEmpty title={t("empty.title")} body={t("empty.body")} />;
  }

  const { count, filter } = shelf;
  if (count === undefined || filter === undefined) {
    throw new Error("Missing shelf messages");
  }

  return (
    <IntlClientProvider locale={locale} messages={{ shelf: { count, filter } }}>
      <ShelfFilters
        items={data.games.map((game) => ({
          id: game.id,
          card: <ShelfCard game={game} />,
        }))}
        records={data.search}
        owners={data.owners}
        choices={data.choices}
        initialPicks={picks}
        layout={layout}
        layoutLabels={layoutLabels}
      />
    </IntlClientProvider>
  );
}
