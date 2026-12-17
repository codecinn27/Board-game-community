import { type Metadata } from "next";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { TopGamesList } from "@/components/top-1000/top-games-list";
import { getAlternates } from "@/i18n/alternates";
import { IntlClientProvider } from "@/i18n/intl-client-provider";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("top1000.meta");
  return {
    title: t("title"),
    description: t("description"),
    alternates: await getAlternates("/top-1000"),
  };
}

// A static shell (spec 0024): the heading, the credit, and the client list,
// which reads `?page=` in the browser and fetches that cached page of ranks
// after the page loads (spec 0025).
export default async function TopPage() {
  const [t, locale, messages] = await Promise.all([
    getTranslations("top1000"),
    getLocale(),
    getMessages(),
  ]);

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold md:text-3xl">{t("heading")}</h1>
        <p className="text-sm text-muted-foreground md:text-base">
          {t("intro")}
        </p>
      </header>
      <IntlClientProvider
        locale={locale}
        messages={{ top1000: messages.top1000 }}
      >
        <TopGamesList />
      </IntlClientProvider>
      <p className="text-center text-sm text-muted-foreground">
        <a
          href="https://boardgamegeek.com"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center rounded-lg px-3 underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
        >
          {t("credit")}
        </a>
      </p>
    </div>
  );
}
