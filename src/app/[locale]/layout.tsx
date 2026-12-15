import { type Metadata, type Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { locale as rootLocale } from "next/root-params";
import { notFound } from "next/navigation";
import { getMessages, getTranslations } from "next-intl/server";
import { AppShell } from "@/components/app-shell/app-shell";
import { SheetHost } from "@/components/game-sheet/sheet-host";
import { IntlClientProvider } from "@/i18n/intl-client-provider";
import { hasLocale, htmlLang, routing } from "@/i18n/routing";
import { themeColors } from "@/lib/design/theme-color";
import { siteBaseUrl } from "@/lib/supabase/env";
import "../globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// `dynamicParams = false` is not allowed with cacheComponents; the hasLocale
// guard below sends any other value to the 404 instead.
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

// No `alternates` here: each page sets its own through getAlternates, so a
// page that forgets cannot inherit the home page's canonical (spec 0005).
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shell");
  return {
    metadataBase: new URL(siteBaseUrl()),
    title: { default: t("brand"), template: t("meta.titleTemplate") },
    description: t("meta.description"),
  };
}

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: themeColors.light,
};

export default async function RootLayout({
  children,
}: LayoutProps<"/[locale]">) {
  const locale = await rootLocale();
  if (!hasLocale(locale)) notFound();
  const messages = await getMessages();

  return (
    <html
      lang={htmlLang[locale]}
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      {/* Browser extensions (Grammarly and the like) add attributes to <body>
          before React loads. This silences that for <body>'s own attributes
          only, not for anything inside it. */}
      <body className="flex min-h-full flex-col" suppressHydrationWarning>
        {/* Locale and time zone flow through. `common.time` (for
            LocalTime, used anywhere), `shell.report` (the header), and the shelf and home error backstops ship to the browser here; other client
            components pick their own namespace, never the whole file. */}
        <IntlClientProvider
          messages={{
            common: { time: messages.common.time },
            shell: { report: messages.shell.report },
            shelf: {
              heading: messages.shelf.heading,
              error: messages.shelf.error,
            },
            home: { error: messages.home.error },
            top1000: {
              heading: messages.top1000.heading,
              error: messages.top1000.error,
            },
          }}
        >
          <AppShell>{children}</AppShell>
          {/* The game sheet (spec 0008): one client dialog, outside <main>,
              above the shell. Cards open it; no navigation happens. */}
          <SheetHost
            labels={{
              close: messages.game.close,
              loading: messages.game.loading,
              errorTitle: messages.game.error.title,
              errorBody: messages.game.error.body,
              errorRetry: messages.game.error.retry,
              notFoundTitle: messages.common.notFound.title,
              notFoundBody: messages.common.notFound.body,
            }}
          />
        </IntlClientProvider>
      </body>
    </html>
  );
}
